import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Headset,
  Lock,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../../../api";
import { getErrorMessage } from "../../../api/errors";
import { useOptionalAuth } from "../../../contexts/AuthContext";
import { useToast } from "../../../contexts/ToastContext";
import { formatTimeOnly } from "../../../i18n/format";
import {
  createSupportSocket,
  dispatchSupportUnreadChanged,
  SUPPORT_UNREAD_CHANGED_EVENT,
} from "../../../realtime/supportSocket";
import { getDefaultRouteForRole, ROLES } from "../../../shared/auth/rbac";
import { Badge, Button, ConfirmDialog, Input, Select, Textarea } from "../../../shared/ui";
import { getTicketCategoryMeta, getTicketStatusMeta } from "./supportConfig";

function makeClientMessageId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function mergeMessages(existing = [], incoming = []) {
  const byId = new Map();
  const byClientId = new Map();
  for (const msg of existing) {
    if (!msg) continue;
    if (msg.id && !String(msg.id).startsWith("pending-")) byId.set(msg.id, msg);
    if (msg.clientMessageId) byClientId.set(msg.clientMessageId, msg);
  }

  const next = existing.filter(Boolean).map((m) => ({ ...m }));
  for (const item of incoming) {
    if (!item) continue;
    if (item.id && byId.has(item.id)) {
      const idx = next.findIndex((m) => m.id === item.id);
      if (idx >= 0) next[idx] = { ...next[idx], ...item, _deliveryState: "sent" };
      continue;
    }
    if (item.clientMessageId && byClientId.has(item.clientMessageId)) {
      const idx = next.findIndex((m) => m.clientMessageId === item.clientMessageId);
      if (idx >= 0) {
        next[idx] = { ...item, _deliveryState: "sent" };
        if (item.id) byId.set(item.id, next[idx]);
        continue;
      }
    }
    const normalized = { ...item, _deliveryState: item._deliveryState || "sent" };
    next.push(normalized);
    if (item.id) byId.set(item.id, normalized);
    if (item.clientMessageId) byClientId.set(item.clientMessageId, normalized);
  }
  return next.sort((a, b) =>
    String(a.createdAt || "").localeCompare(String(b.createdAt || "")),
  );
}

export default function LiveChatWidget() {
  const { t, i18n } = useTranslation(["support", "common"]);
  const auth = useOptionalAuth();
  const { showToast } = useToast();
  const isAuthenticated = Boolean(auth?.isAuthenticated);
  const role = auth?.role ?? ROLES.GUEST;
  const user = auth?.user ?? null;
  const isCustomer = isAuthenticated && role === ROLES.CUSTOMER;
  const isStaffMember = isAuthenticated && (auth?.isStaff || auth?.isAdmin);

  const [open, setOpen] = useState(false);
  const [view, setView] = useState("list"); // 'list' | 'new' | 'thread'
  const [wsStatus, setWsStatus] = useState("idle");
  const [conversations, setConversations] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [unreadTotal, setUnreadTotal] = useState(0);

  const [activeTicket, setActiveTicket] = useState(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [closingChat, setClosingChat] = useState(false);

  const [newCategory, setNewCategory] = useState("BOOKING");
  const [newBookingCode, setNewBookingCode] = useState("");
  const [newInitialMessage, setNewInitialMessage] = useState("");
  const [startingChat, setStartingChat] = useState(false);
  const [startError, setStartError] = useState("");

  const socketRef = useRef(null);
  const activeTicketIdRef = useRef(null);
  const threadBottomRef = useRef(null);

  useEffect(() => {
    activeTicketIdRef.current = activeTicket?.id ?? null;
  }, [activeTicket?.id]);

  const refreshUnread = useCallback(async () => {
    if (!isCustomer || typeof api?.support?.unreadSummary !== "function") {
      setUnreadTotal(0);
      return;
    }
    try {
      const summary = await api.support.unreadSummary();
      setUnreadTotal(Number(summary?.unreadMessages ?? 0));
    } catch {
      // Best-effort counter update.
    }
  }, [isCustomer]);

  const loadConversations = useCallback(async () => {
    if (!isCustomer) return;
    setLoadingList(true);
    try {
      const result = await api.support.listMine({ limit: 20 });
      const items = result?.data ?? [];
      setConversations(items);
    } catch {
      // Keep previous list quietly.
    } finally {
      setLoadingList(false);
    }
  }, [isCustomer]);

  const markTicketAsRead = useCallback(
    async (ticketId) => {
      if (!ticketId || typeof api?.support?.markRead !== "function") return;
      try {
        await api.support.markRead(ticketId);
        socketRef.current?.markRead(ticketId);
        setConversations((prev) =>
          prev.map((item) =>
            item.id === ticketId ? { ...item, unreadCount: 0 } : item,
          ),
        );
        dispatchSupportUnreadChanged();
        await refreshUnread();
      } catch {
        // Ignore silent mark-read failure.
      }
    },
    [refreshUnread],
  );

  const openThread = useCallback(
    async (ticketId) => {
      if (!ticketId) return;
      setView("thread");
      setLoadingThread(true);
      try {
        const detail = await api.support.getById(ticketId);
        setActiveTicket(detail);
        const initialMsgs = detail?.messages ?? [];
        setMessages(mergeMessages([], initialMsgs));
        const lastTimestamp = initialMsgs.at(-1)?.createdAt || null;
        socketRef.current?.joinTicket(detail.id, { after: lastTimestamp });
        await markTicketAsRead(detail.id);
      } catch (err) {
        showToast(getErrorMessage(err), "error");
        setView("list");
      } finally {
        setLoadingThread(false);
      }
    },
    [markTicketAsRead, showToast],
  );

  useEffect(() => {
    if (!isCustomer) {
      setConversations([]);
      setUnreadTotal(0);
      setActiveTicket(null);
      setMessages([]);
      setView("list");
      return undefined;
    }

    refreshUnread();
    const handleUnreadChange = () => refreshUnread();
    window.addEventListener(SUPPORT_UNREAD_CHANGED_EVENT, handleUnreadChange);

    const socket = createSupportSocket({
      onStatusChange: setWsStatus,
      onMessageCreated: ({ ticketId, message, ticket }) => {
        if (ticket) {
          setConversations((prev) => {
            const exists = prev.some((c) => c.id === ticket.id);
            const updated = exists
              ? prev.map((c) => (c.id === ticket.id ? { ...c, ...ticket } : c))
              : [ticket, ...prev];
            return updated;
          });
        }
        if (activeTicketIdRef.current === ticketId && message) {
          setMessages((prev) => mergeMessages(prev, [message]));
          if (message.senderId !== user?.id) {
            void markTicketAsRead(ticketId);
          }
        } else {
          void refreshUnread();
          if (open) void loadConversations();
        }
      },
      onMissedMessages: ({ ticketId, messages: missed }) => {
        if (activeTicketIdRef.current === ticketId && missed?.length) {
          setMessages((prev) => mergeMessages(prev, missed));
        }
      },
      onMessageAck: ({ ticketId, clientMessageId, message }) => {
        if (activeTicketIdRef.current === ticketId && message) {
          setMessages((prev) =>
            mergeMessages(prev, [{ ...message, clientMessageId }]),
          );
        }
      },
      onTicketUpdated: ({ ticketId, ticket }) => {
        if (!ticket) return;
        setConversations((prev) =>
          prev.map((c) => (c.id === ticketId ? { ...c, ...ticket } : c)),
        );
        if (activeTicketIdRef.current === ticketId) {
          setActiveTicket((prev) => (prev ? { ...prev, ...ticket } : ticket));
        }
      },
      onError: ({ ticketId, clientMessageId, message }) => {
        if (clientMessageId && activeTicketIdRef.current === ticketId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.clientMessageId === clientMessageId
                ? { ...m, _deliveryState: "failed", _deliveryError: message }
                : m,
            ),
          );
        }
      },
    });
    socketRef.current = socket;

    return () => {
      window.removeEventListener(SUPPORT_UNREAD_CHANGED_EVENT, handleUnreadChange);
      socket.close();
      socketRef.current = null;
    };
  }, [isCustomer, loadConversations, markTicketAsRead, open, refreshUnread, user?.id]);

  useEffect(() => {
    if (open && isCustomer && view === "list") {
      loadConversations();
    }
  }, [isCustomer, loadConversations, open, view]);

  useEffect(() => {
    if (open && view === "thread") {
      threadBottomRef.current?.scrollIntoView?.({ behavior: "smooth" });
    }
  }, [messages.length, open, view]);

  const handleStartLiveChat = async (event) => {
    event.preventDefault();
    if (startingChat) return;
    const body = newInitialMessage.trim();
    if (!body) {
      setStartError(t("support:liveChat.messagePlaceholder"));
      return;
    }

    setStartingChat(true);
    setStartError("");
    const clientMessageId = makeClientMessageId();
    try {
      const created = await api.support.createTicket({
        channel: "LIVE_CHAT",
        category: newCategory,
        bookingCode: newBookingCode.trim(),
        initialMessage: body,
        clientMessageId,
      });
      setNewInitialMessage("");
      setNewBookingCode("");
      setActiveTicket(created);
      setMessages(mergeMessages([], created.messages ?? []));
      setConversations((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      setView("thread");
      socketRef.current?.joinTicket(created.id, {
        after: created.messages?.at(-1)?.createdAt || null,
      });
      dispatchSupportUnreadChanged();
    } catch (err) {
      setStartError(getErrorMessage(err));
    } finally {
      setStartingChat(false);
    }
  };

  const deliverMessage = async ({ ticketId, body, clientMessageId }) => {
    const sentViaWs = socketRef.current?.isConnected()
      ? socketRef.current.sendMessage({ ticketId, body, clientMessageId })
      : false;

    if (sentViaWs) {
      window.setTimeout(async () => {
        // Fallback reconciliation only if still in 'sending' after 3s.
        let stillPending = false;
        setMessages((prev) => {
          stillPending = prev.some(
            (m) => m.clientMessageId === clientMessageId && m._deliveryState === "sending",
          );
          return prev;
        });
        if (!stillPending) return;
        try {
          const result = await api.support.reply(ticketId, { body, clientMessageId });
          if (result?.message) {
            setMessages((prev) =>
              mergeMessages(prev, [
                {
                  ...result.message,
                  clientMessageId: result.message.clientMessageId || clientMessageId,
                },
              ]),
            );
          }
        } catch (err) {
          const msg = getErrorMessage(err);
          setMessages((prev) =>
            prev.map((m) =>
              m.clientMessageId === clientMessageId
                ? { ...m, _deliveryState: "failed", _deliveryError: msg }
                : m,
            ),
          );
        }
      }, 3000);
      return;
    }

    try {
      const result = await api.support.reply(ticketId, { body, clientMessageId });
      if (result?.message) {
        setMessages((prev) =>
          mergeMessages(prev, [
            {
              ...result.message,
              clientMessageId: result.message.clientMessageId || clientMessageId,
            },
          ]),
        );
      }
      if (result?.ticket) {
        setActiveTicket((prev) => (prev ? { ...prev, ...result.ticket } : result.ticket));
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      setMessages((prev) =>
        prev.map((m) =>
          m.clientMessageId === clientMessageId
            ? { ...m, _deliveryState: "failed", _deliveryError: msg }
            : m,
        ),
      );
      showToast(msg, "error");
    }
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();
    if (!activeTicket) return;
    const body = draft.trim();
    if (!body) return;

    const clientMessageId = makeClientMessageId();
    const optimistic = {
      id: `pending-${clientMessageId}`,
      ticketId: activeTicket.id,
      clientMessageId,
      senderId: user?.id,
      senderRole: "customer",
      senderName: user?.fullName,
      body,
      createdAt: new Date().toISOString(),
      _deliveryState: "sending",
    };

    setDraft("");
    setMessages((prev) => [...prev, optimistic]);
    await deliverMessage({ ticketId: activeTicket.id, body, clientMessageId });
  };

  const handleRetryMessage = async (msg) => {
    if (!activeTicket || !msg?.clientMessageId) return;
    setMessages((prev) =>
      prev.map((m) =>
        m.clientMessageId === msg.clientMessageId
          ? { ...m, _deliveryState: "sending", _deliveryError: undefined }
          : m,
      ),
    );
    await deliverMessage({
      ticketId: activeTicket.id,
      body: msg.body,
      clientMessageId: msg.clientMessageId,
    });
  };

  const handleConfirmCloseChat = async () => {
    if (!activeTicket || closingChat) return;
    setClosingChat(true);
    try {
      const updated = await api.support.closeTicket(activeTicket.id);
      setActiveTicket((prev) => (prev ? { ...prev, ...updated } : updated));
      setConversations((prev) =>
        prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)),
      );
      setCloseConfirmOpen(false);
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setClosingChat(false);
    }
  };

  const categories = useMemo(
    () =>
      ["BOOKING", "PAYMENT", "ACCOUNT", "SERVICE", "COMPLAINT", "OTHER"].map((code) => ({
        value: code,
        label: getTicketCategoryMeta(code, i18n.language).label,
      })),
    [i18n.language],
  );

  const canSendReply =
    activeTicket &&
    activeTicket.status !== "CLOSED" &&
    activeTicket.status !== "RESOLVED";

  const connectionBadge =
    wsStatus === "connected"
      ? { icon: <Wifi size={12} aria-hidden="true" />, label: t("support:liveChat.connectionConnected"), cls: "is-online" }
      : wsStatus === "connecting" || wsStatus === "reconnecting"
        ? { icon: <Clock3 size={12} aria-hidden="true" />, label: t("support:liveChat.connectionConnecting"), cls: "is-syncing" }
        : { icon: <WifiOff size={12} aria-hidden="true" />, label: t("support:liveChat.connectionDisconnected"), cls: "is-offline" };

  return (
    <div className="livechat-root">
      {open && (
        <section
          className="livechat-panel"
          role="dialog"
          aria-label={t("support:liveChat.title")}
          data-testid="live-chat-panel"
        >
          <header className="livechat-panel__header">
            <div className="livechat-panel__title-row">
              {isCustomer && view !== "list" && (
                <button
                  type="button"
                  className="livechat-icon-btn"
                  aria-label={t("support:liveChat.backToList")}
                  onClick={() => {
                    if (activeTicket?.id) socketRef.current?.leaveTicket(activeTicket.id);
                    setActiveTicket(null);
                    setView("list");
                    void loadConversations();
                  }}
                >
                  <ArrowLeft size={17} />
                </button>
              )}
              <div>
                <strong>{t("support:liveChat.title")}</strong>
                {isCustomer ? (
                  <span className={`livechat-conn ${connectionBadge.cls}`}>
                    {connectionBadge.icon}
                    {connectionBadge.label}
                  </span>
                ) : (
                  <small>{t("support:liveChat.subtitle")}</small>
                )}
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {isCustomer && view === "list" && (
                <button
                  type="button"
                  className="livechat-icon-btn"
                  aria-label={t("support:liveChat.newChatBtn")}
                  onClick={() => setView("new")}
                  data-testid="live-chat-new-btn"
                >
                  <Plus size={17} />
                </button>
              )}
              {isCustomer && view === "thread" && activeTicket && activeTicket.status !== "CLOSED" && (
                <button
                  type="button"
                  className="livechat-icon-btn"
                  aria-label={t("support:liveChat.closeChat")}
                  title={t("support:liveChat.closeChat")}
                  onClick={() => setCloseConfirmOpen(true)}
                >
                  <Lock size={15} />
                </button>
              )}
              <button
                type="button"
                className="livechat-icon-btn"
                aria-label={t("common:app.close")}
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
          </header>

          <div className="livechat-panel__body">
            {!isAuthenticated && (
              <div className="livechat-empty-state">
                <Headset size={32} aria-hidden="true" />
                <h3>{t("support:liveChat.guestTitle")}</h3>
                <p>{t("support:liveChat.guestBody")}</p>
                <div className="livechat-empty-actions">
                  <Button variant="primary" size="sm" to="/login" onClick={() => setOpen(false)}>
                    {t("support:liveChat.guestLoginBtn")}
                  </Button>
                  <Button variant="outline" size="sm" to="/help" onClick={() => setOpen(false)}>
                    {t("support:liveChat.guestHelpBtn")}
                  </Button>
                </div>
              </div>
            )}

            {isStaffMember && (
              <div className="livechat-empty-state">
                <Headset size={32} aria-hidden="true" />
                <h3>{t("support:liveChat.staffInfoTitle")}</h3>
                <p>{t("support:liveChat.staffInfoBody")}</p>
                <Button
                  variant="primary"
                  size="sm"
                  to={role === ROLES.ADMIN ? "/admin/support" : getDefaultRouteForRole(role)}
                  onClick={() => setOpen(false)}
                >
                  {t("support:liveChat.staffQueueBtn")}
                </Button>
              </div>
            )}

            {isCustomer && view === "list" && (
              <div className="livechat-list-wrap">
                <div className="livechat-list-toolbar">
                  <Button
                    variant="accent"
                    size="sm"
                    fullWidth
                    leftIcon={<Plus size={15} />}
                    onClick={() => setView("new")}
                    data-testid="live-chat-start-cta"
                  >
                    {t("support:liveChat.newChatBtn")}
                  </Button>
                </div>
                {loadingList && conversations.length === 0 ? (
                  <p className="livechat-muted">{t("common:app.loading")}</p>
                ) : conversations.length === 0 ? (
                  <div className="livechat-empty-state">
                    <MessageCircle size={28} aria-hidden="true" />
                    <p>{t("support:liveChat.emptyConversations")}</p>
                  </div>
                ) : (
                  <div className="livechat-conv-list">
                    {conversations.map((item) => {
                      const st = getTicketStatusMeta(item.status, i18n.language);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="livechat-conv-item"
                          onClick={() => openThread(item.id)}
                          data-testid={`live-chat-thread-${item.ticketCode}`}
                        >
                          <div className="livechat-conv-item__top">
                            <strong>{item.subject}</strong>
                            {item.unreadCount > 0 && (
                              <span className="livechat-unread-pill">{item.unreadCount}</span>
                            )}
                          </div>
                          <p className="livechat-conv-item__preview">
                            {item.lastMessagePreview || item.description}
                          </p>
                          <div className="livechat-conv-item__meta">
                            <Badge tone={st.tone} dot>
                              {st.shortLabel}
                            </Badge>
                            <span>{formatTimeOnly(item.lastMessageAt || item.updatedAt, i18n.language)}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {isCustomer && view === "new" && (
              <form className="livechat-new-form" onSubmit={handleStartLiveChat} noValidate>
                <h4>{t("support:liveChat.startTitle")}</h4>
                <Select
                  aria-label={t("support:liveChat.topicLabel")}
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  options={categories}
                />
                <Input
                  value={newBookingCode}
                  onChange={(e) => setNewBookingCode(e.target.value)}
                  placeholder={t("support:liveChat.bookingCodePlaceholder")}
                  aria-label={t("support:liveChat.bookingCodeLabel")}
                />
                <Textarea
                  rows={4}
                  maxLength={2000}
                  value={newInitialMessage}
                  onChange={(e) => {
                    setNewInitialMessage(e.target.value);
                    setStartError("");
                  }}
                  placeholder={t("support:liveChat.messagePlaceholder")}
                  aria-label={t("support:liveChat.messagePlaceholder")}
                />
                {startError && (
                  <div className="form-alert form-alert--error" role="alert">
                    {startError}
                  </div>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  fullWidth
                  loading={startingChat}
                  rightIcon={<Send size={15} />}
                  data-testid="live-chat-create-submit"
                >
                  {t("support:liveChat.sendBtn")}
                </Button>
              </form>
            )}

            {isCustomer && view === "thread" && (
              <div className="livechat-thread-wrap">
                {activeTicket && (
                  <div className="livechat-thread-meta">
                    <code>{activeTicket.ticketCode}</code>
                    <Badge tone={getTicketStatusMeta(activeTicket.status, i18n.language).tone} dot>
                      {getTicketStatusMeta(activeTicket.status, i18n.language).shortLabel}
                    </Badge>
                    <Link
                      className="text-link"
                      to="/account/support"
                      onClick={() => setOpen(false)}
                      style={{ marginLeft: "auto", fontSize: "0.75rem" }}
                    >
                      {t("common:nav.mySupport")}
                    </Link>
                  </div>
                )}

                <div className="livechat-messages" data-testid="live-chat-messages">
                  {loadingThread ? (
                    <p className="livechat-muted">{t("common:app.loading")}</p>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.senderId === user?.id || msg.senderRole === "customer";
                      return (
                        <div
                          key={msg.id || msg.clientMessageId}
                          className={`livechat-bubble ${isMine ? "livechat-bubble--mine" : "livechat-bubble--staff"}`}
                        >
                          {!isMine && (
                            <span className="livechat-bubble__sender">
                              {msg.senderName || "CloudStay Support"}
                            </span>
                          )}
                          <p>{msg.body}</p>
                          <div className="livechat-bubble__foot">
                            <time>{formatTimeOnly(msg.createdAt, i18n.language)}</time>
                            {isMine && msg._deliveryState === "sending" && (
                              <span>{t("support:liveChat.sendingLabel")}</span>
                            )}
                            {isMine && msg._deliveryState === "sent" && (
                              <span>
                                <CheckCircle2 size={11} aria-hidden="true" />
                              </span>
                            )}
                            {isMine && msg._deliveryState === "failed" && (
                              <button
                                type="button"
                                className="livechat-retry-btn"
                                onClick={() => handleRetryMessage(msg)}
                              >
                                <RefreshCw size={11} aria-hidden="true" />{" "}
                                {t("support:liveChat.retrySend")}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={threadBottomRef} />
                </div>

                {canSendReply ? (
                  <form className="livechat-composer" onSubmit={handleSendMessage}>
                    <Input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={t("support:liveChat.replyPlaceholder")}
                      aria-label={t("support:liveChat.replyPlaceholder")}
                      data-testid="live-chat-input"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={!draft.trim()}
                      data-testid="live-chat-send-btn"
                      aria-label={t("support:liveChat.sendBtn")}
                    >
                      <Send size={15} />
                    </Button>
                  </form>
                ) : (
                  <div className="livechat-closed-notice" role="status">
                    {activeTicket?.status === "CLOSED"
                      ? t("support:liveChat.closedBanner")
                      : t("support:liveChat.resolvedBanner")}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      <button
        type="button"
        className="livechat-launcher"
        aria-label={
          unreadTotal > 0
            ? t("support:liveChat.launcherUnread", { count: unreadTotal })
            : t("support:liveChat.launcherLabel")
        }
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        data-testid="live-chat-launcher"
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
        <span className="livechat-launcher__label">{t("support:liveChat.launcherLabel")}</span>
        {unreadTotal > 0 && (
          <span className="livechat-launcher__badge" data-testid="live-chat-unread-badge">
            {unreadTotal > 99 ? "99+" : unreadTotal}
          </span>
        )}
      </button>

      <ConfirmDialog
        open={closeConfirmOpen}
        onClose={() => !closingChat && setCloseConfirmOpen(false)}
        onConfirm={handleConfirmCloseChat}
        title={t("support:liveChat.closeChatConfirmTitle")}
        description={t("support:liveChat.closeChatConfirmDesc")}
        loading={closingChat}
      />
    </div>
  );
}
