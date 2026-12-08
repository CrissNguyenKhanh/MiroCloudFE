import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  History,
  Lock,
  MessageSquare,
  Send,
  UserCheck,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../../../api";
import { getErrorMessage } from "../../../api/errors";
import { useToast } from "../../../contexts/ToastContext";
import {
  dispatchSupportUnreadChanged,
  SUPPORT_MESSAGE_EVENT,
  SUPPORT_TICKET_UPDATED_EVENT,
} from "../../../realtime/supportSocket";
import {
  Badge,
  Button,
  Card,
  CardBody,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  RoleBadge,
  Select,
  Textarea,
} from "../../../shared/ui";
import {
  formatSupportDateTime,
  getTicketCategoryMeta,
  getTicketCategoryOptions,
  getTicketPriorityMeta,
  getTicketPriorityOptions,
  getTicketStatusMeta,
  historyActionLabel,
  TICKET_CHANNEL_META,
  TICKET_STATUS_META,
} from "./supportConfig";

function makeClientMsgId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `reply-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function TicketDetailDrawer({
  ticketId,
  open,
  onClose,
  mode = "customer",
  onUpdated,
  socket = null,
}) {
  const { t, i18n } = useTranslation(["support", "common"]);
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  const isStaffMode = mode === "staff";
  const [ticket, setTicket] = useState(null);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [replyError, setReplyError] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [closingTicket, setClosingTicket] = useState(false);

  const [editCategory, setEditCategory] = useState("OTHER");
  const [editPriority, setEditPriority] = useState("NORMAL");
  const [nextStatus, setNextStatus] = useState("IN_PROGRESS");
  const [resolutionNote, setResolutionNote] = useState("");

  const { showToast } = useToast();
  const threadBottomRef = useRef(null);

  const syncEditFields = useCallback((data) => {
    if (!data) return;
    setEditCategory(data.category || "OTHER");
    setEditPriority(data.priority || "NORMAL");
    setNextStatus(data.status || "OPEN");
    setResolutionNote(data.resolutionNote || "");
  }, []);

  const markRead = useCallback(async (id) => {
    if (!id || typeof api?.support?.markRead !== "function") return;
    try {
      await api.support.markRead(id);
      socket?.markRead?.(id);
      dispatchSupportUnreadChanged();
    } catch {
      // Ignore silent read-tracking failure.
    }
  }, [socket]);

  const loadDetail = useCallback(async () => {
    if (!ticketId) return;
    setStatus("loading");
    setError("");
    try {
      const detail = await api.support.getById(ticketId);
      setTicket(detail);
      syncEditFields(detail);
      setStatus("success");
      const lastAt = detail?.messages?.at(-1)?.createdAt || null;
      socket?.joinTicket?.(detail.id, { after: lastAt });
      void markRead(detail.id);
    } catch (loadError) {
      setError(getErrorMessage(loadError, isEn ? "Unable to load ticket details." : "Không thể tải chi tiết yêu cầu hỗ trợ."));
      setStatus("error");
    }
  }, [isEn, markRead, socket, syncEditFields, ticketId]);

  useEffect(() => {
    if (open && ticketId) {
      setReplyBody("");
      setReplyError("");
      loadDetail();
      return () => {
        socket?.leaveTicket?.(ticketId);
      };
    }
    setTicket(null);
    setStatus("idle");
    return undefined;
  }, [loadDetail, open, socket, ticketId]);

  useEffect(() => {
    if (!open || !ticketId) return undefined;
    const handleMessageEvent = (event) => {
      const detail = event?.detail;
      if (!detail || detail.ticketId !== ticketId) return;
      setTicket((prev) => {
        if (!prev) return prev;
        const incoming = detail.message;
        const existingMsgs = prev.messages ?? [];
        const hasDup =
          incoming &&
          existingMsgs.some(
            (m) =>
              m.id === incoming.id ||
              (incoming.clientMessageId && m.clientMessageId === incoming.clientMessageId),
          );
        const nextMessages = incoming && !hasDup ? [...existingMsgs, incoming] : existingMsgs;
        return {
          ...prev,
          ...(detail.ticket ?? {}),
          messages: nextMessages,
        };
      });
      if (detail.message) void markRead(ticketId);
    };

    const handleUpdatedEvent = (event) => {
      const detail = event?.detail;
      if (!detail || detail.ticketId !== ticketId || !detail.ticket) return;
      setTicket((prev) => (prev ? { ...prev, ...detail.ticket } : prev));
      syncEditFields(detail.ticket);
    };

    window.addEventListener(SUPPORT_MESSAGE_EVENT, handleMessageEvent);
    window.addEventListener(SUPPORT_TICKET_UPDATED_EVENT, handleUpdatedEvent);
    return () => {
      window.removeEventListener(SUPPORT_MESSAGE_EVENT, handleMessageEvent);
      window.removeEventListener(SUPPORT_TICKET_UPDATED_EVENT, handleUpdatedEvent);
    };
  }, [markRead, open, syncEditFields, ticketId]);

  useEffect(() => {
    if (open && ticket?.messages?.length) {
      threadBottomRef.current?.scrollIntoView?.({ behavior: "smooth" });
    }
  }, [open, ticket?.messages?.length]);

  const handleClaim = async () => {
    if (!ticket || claiming) return;
    setClaiming(true);
    try {
      const updated = await api.support.claim(ticket.id);
      setTicket(updated);
      syncEditFields(updated);
      showToast(`Đã tiếp nhận yêu cầu ${updated.ticketCode}.`);
      onUpdated?.(updated);
    } catch (claimError) {
      showToast(getErrorMessage(claimError, "Không thể tiếp nhận yêu cầu."), "error");
    } finally {
      setClaiming(false);
    }
  };

  const handleReply = async (event) => {
    event.preventDefault();
    if (!ticket || sendingReply) return;
    const trimmed = replyBody.trim();
    if (!trimmed) {
      setReplyError(t("support:drawer.replyPlaceholder"));
      return;
    }

    setSendingReply(true);
    setReplyError("");
    try {
      const result = await api.support.reply(ticket.id, {
        body: trimmed,
        clientMessageId: makeClientMsgId(),
      });
      if (result?.ticket) {
        setTicket(result.ticket);
        syncEditFields(result.ticket);
        onUpdated?.(result.ticket);
      } else {
        await loadDetail();
      }
      setReplyBody("");
      showToast(t("support:drawer.replyToast"));
    } catch (err) {
      const msg = getErrorMessage(err);
      setReplyError(msg);
      showToast(msg, "error");
    } finally {
      setSendingReply(false);
    }
  };

  const handleStatusUpdate = async (overridePayload = null) => {
    if (!ticket || updatingStatus) return;
    const payload = overridePayload ?? {
      ...(nextStatus !== ticket.status ? { status: nextStatus } : {}),
      ...(editCategory !== ticket.category ? { category: editCategory } : {}),
      ...(editPriority !== ticket.priority ? { priority: editPriority } : {}),
      ...(resolutionNote.trim() !== (ticket.resolutionNote ?? "")
        ? { resolutionNote: resolutionNote.trim() || null }
        : {}),
    };

    if (Object.keys(payload).length === 0) {
      showToast("Chưa có thay đổi nào để cập nhật.", "info");
      return;
    }

    setUpdatingStatus(true);
    try {
      const updated = await api.support.updateStatus(ticket.id, payload);
      setTicket(updated);
      syncEditFields(updated);
      showToast(`Đã cập nhật yêu cầu ${updated.ticketCode}.`);
      onUpdated?.(updated);
    } catch (err) {
      showToast(getErrorMessage(err, "Không thể cập nhật trạng thái."), "error");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleConfirmCloseTicket = async () => {
    if (!ticket || closingTicket) return;
    setClosingTicket(true);
    try {
      const updated = isStaffMode
        ? await api.support.updateStatus(ticket.id, { status: "CLOSED" })
        : await api.support.closeTicket(ticket.id, {
            note: "Khách hàng xác nhận đóng yêu cầu",
          });
      setTicket(updated);
      syncEditFields(updated);
      setCloseConfirmOpen(false);
      showToast(`Đã đóng yêu cầu ${updated.ticketCode}.`);
      onUpdated?.(updated);
    } catch (err) {
      showToast(getErrorMessage(err, "Không thể đóng yêu cầu."), "error");
    } finally {
      setClosingTicket(false);
    }
  };

  const catMeta = getTicketCategoryMeta(ticket?.category, i18n.language);
  const priMeta = getTicketPriorityMeta(ticket?.priority, i18n.language);
  const stMeta = getTicketStatusMeta(ticket?.status, i18n.language);
  const chMeta = TICKET_CHANNEL_META[ticket?.channel] ?? TICKET_CHANNEL_META.TICKET;

  const canReply =
    ticket &&
    ticket.status !== "CLOSED" &&
    (isStaffMode || ticket.status !== "RESOLVED");

  return (
    <Drawer
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow={
        ticket
          ? `${isEn ? chMeta.enLabel : chMeta.label} · ${ticket.ticketCode}`
          : isEn
            ? "Support Details"
            : "Chi tiết hỗ trợ"
      }
      title={ticket?.subject || (isEn ? "Support Request Details" : "Chi tiết yêu cầu hỗ trợ")}
      subtitle={
        ticket
          ? `${t("support:drawer.createdAt")}: ${formatSupportDateTime(ticket.createdAt, i18n.language)}${
              ticket.bookingCode ? ` · ${t("support:drawer.bookingCode")}: ${ticket.bookingCode}` : ""
            }`
          : ""
      }
    >
      {(status === "idle" || status === "loading") && <LoadingState label={t("common:app.loading")} />}
      {status === "error" && <ErrorState message={error} onRetry={loadDetail} />}
      {status === "success" && ticket && (
        <div className="platform-stack">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <Badge tone={chMeta.tone}>{isEn ? chMeta.enLabel : chMeta.label}</Badge>
              <Badge tone={stMeta.tone} dot>
                {stMeta.label}
              </Badge>
              <Badge tone={catMeta.tone}>{catMeta.label}</Badge>
              <Badge tone={priMeta.tone}>{priMeta.label}</Badge>
              {ticket.bookingCode && (
                <Badge tone="neutral">Booking: {ticket.bookingCode}</Badge>
              )}
            </div>
            {!isStaffMode && ticket.status !== "CLOSED" && (
              <Button
                size="sm"
                variant="outline"
                disabled={closingTicket || sendingReply}
                onClick={() => setCloseConfirmOpen(true)}
                leftIcon={<Lock size={14} />}
              >
                {t("support:drawer.closeTicket")}
              </Button>
            )}
          </div>

          <Card surface="ivory">
            <CardBody>
              <div className="platform-stack" style={{ gap: 10 }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }}>
                  <div style={{ fontSize: "0.84rem", color: "var(--cs-text-secondary)" }}>
                    <strong>Khách hàng:</strong> {ticket.customerName || "Khách hàng"} (
                    {ticket.customerEmail || "—"})
                  </div>
                  <div style={{ fontSize: "0.84rem", color: "var(--cs-text-secondary)" }}>
                    <strong>Phụ trách:</strong>{" "}
                    {ticket.assignedToName ? (
                      <span>{ticket.assignedToName}</span>
                    ) : (
                      <span>Chưa tiếp nhận</span>
                    )}
                  </div>
                </div>
                <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.6, fontSize: "0.92rem" }}>
                  {ticket.description}
                </p>
                {ticket.resolutionNote && (
                  <div className="inline-notice inline-notice--success" style={{ marginTop: 4 }}>
                    <strong>Kết quả xử lý:</strong> {ticket.resolutionNote}
                  </div>
                )}
              </div>
            </CardBody>
          </Card>

          {isStaffMode && (
            <Card>
              <CardBody>
                <div className="platform-stack" style={{ gap: 14 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: "0.92rem", color: "var(--cs-navy-950)" }}>
                      Điều phối & Trạng thái xử lý
                    </strong>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {ticket.status !== "CLOSED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={claiming}
                          disabled={claiming || updatingStatus}
                          onClick={handleClaim}
                          leftIcon={<UserCheck size={15} />}
                        >
                          {ticket.assignedTo ? "Nhận lại xử lý" : "Tiếp nhận yêu cầu"}
                        </Button>
                      )}
                      {(ticket.status === "OPEN" || ticket.status === "IN_PROGRESS") && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={updatingStatus || claiming}
                          onClick={() =>
                            handleStatusUpdate({
                              status: "RESOLVED",
                              ...(resolutionNote.trim() ? { resolutionNote: resolutionNote.trim() } : {}),
                            })
                          }
                          leftIcon={<CheckCircle2 size={15} />}
                        >
                          Đánh dấu đã giải quyết
                        </Button>
                      )}
                      {ticket.status !== "CLOSED" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={updatingStatus || claiming || closingTicket}
                          onClick={() => setCloseConfirmOpen(true)}
                          leftIcon={<Lock size={15} />}
                        >
                          {t("support:drawer.closeStaffTicket")}
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="form-grid form-grid--three">
                      <FormField label={t("support:queue.filterCategory")} htmlFor="ticket-edit-category">
                      <Select
                        id="ticket-edit-category"
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        options={getTicketCategoryOptions(i18n.language)}
                      />
                    </FormField>
                    <FormField label={t("support:queue.filterPriority")} htmlFor="ticket-edit-priority">
                      <Select
                        id="ticket-edit-priority"
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value)}
                        options={getTicketPriorityOptions(i18n.language)}
                      />
                    </FormField>
                    <FormField label={t("support:queue.filterStatus")} htmlFor="ticket-edit-status">
                      <Select
                        id="ticket-edit-status"
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value)}
                        options={Object.values(TICKET_STATUS_META).map((s) => ({
                          value: s.value,
                          label: isEn ? s.enLabel : s.label,
                        }))}
                      />
                    </FormField>
                  </div>

                  <FormField
                    label={t("support:drawer.resolutionNoteLabel")}
                    htmlFor="ticket-resolution-note"
                  >
                    <Textarea
                      id="ticket-resolution-note"
                      rows={2}
                      maxLength={500}
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      placeholder={t("support:drawer.resolutionNotePlaceholder")}
                    />
                  </FormField>

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <Button
                      size="sm"
                      variant="accent"
                      loading={updatingStatus}
                      disabled={updatingStatus || claiming}
                      onClick={() => handleStatusUpdate()}
                      leftIcon={<ClipboardCheck size={15} />}
                    >
                      {t("support:drawer.saveChanges")}
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          <div className="platform-stack" style={{ gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <MessageSquare size={17} style={{ color: "var(--cs-navy-800)" }} aria-hidden="true" />
              <strong style={{ fontSize: "0.95rem", color: "var(--cs-navy-950)" }}>
                {t("support:drawer.conversation")} ({ticket.messages?.length ?? 0})
              </strong>
            </div>

            {!ticket.messages?.length ? (
              <EmptyState
                title={isEn ? "No messages yet" : "Chưa có phản hồi nào"}
                message={
                  isStaffMode
                    ? isEn
                      ? "Claim and send the first response to the guest."
                      : "Hãy tiếp nhận và gửi phản hồi đầu tiên cho khách hàng."
                    : isEn
                      ? "Our CloudStay support team will reply as soon as possible."
                      : "Đội ngũ hỗ trợ CloudStay sẽ phản hồi yêu cầu của bạn sớm nhất."
                }
              />
            ) : (
              <div className="support-thread">
                {ticket.messages.map((msg) => {
                  const fromStaff = msg.senderRole && msg.senderRole !== "customer";
                  return (
                    <div
                      key={msg.id}
                      className={`support-message${fromStaff ? " support-message--staff" : " support-message--customer"}`}
                    >
                      <div className="support-message__meta">
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <strong>{msg.senderName || msg.senderEmail || "CloudStay"}</strong>
                          <RoleBadge role={msg.senderRole} />
                        </div>
                        <time>{formatSupportDateTime(msg.createdAt, i18n.language)}</time>
                      </div>
                      <p className="support-message__body">{msg.body}</p>
                    </div>
                  );
                })}
                <div ref={threadBottomRef} />
              </div>
            )}

            {canReply ? (
              <form className="stack-form" onSubmit={handleReply} noValidate>
                <FormField
                  label={isStaffMode ? t("support:drawer.replyToCustomer") : t("support:liveChat.replyPlaceholder")}
                  htmlFor="ticket-reply-body"
                  error={replyError}
                >
                  <Textarea
                    id="ticket-reply-body"
                    rows={3}
                    maxLength={2000}
                    showCount
                    value={replyBody}
                    onChange={(e) => {
                      setReplyBody(e.target.value);
                      setReplyError("");
                    }}
                    placeholder={t("support:drawer.replyPlaceholder")}
                    invalid={Boolean(replyError)}
                  />
                </FormField>
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={sendingReply}
                    disabled={sendingReply}
                    leftIcon={<Send size={15} />}
                  >
                    {sendingReply ? t("support:customer.submitting") : t("support:drawer.sendReply")}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="inline-notice" role="status">
                {ticket.status === "CLOSED"
                  ? t("support:liveChat.closedBanner")
                  : t("support:liveChat.resolvedBanner")}
              </div>
            )}
          </div>

          {ticket.history?.length > 0 && (
            <div className="platform-stack" style={{ gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <History size={16} style={{ color: "var(--cs-navy-800)" }} aria-hidden="true" />
                <strong style={{ fontSize: "0.9rem", color: "var(--cs-navy-950)" }}>
                  {t("support:drawer.history")} ({ticket.history.length})
                </strong>
              </div>
              <div className="support-history-list">
                {ticket.history.map((entry) => (
                  <div key={entry.id} className="support-history-item">
                    <div>
                      <strong>{historyActionLabel(entry, i18n.language)}</strong>
                      {entry.note && <small>{entry.note}</small>}
                    </div>
                    <time>{formatSupportDateTime(entry.createdAt, i18n.language)}</time>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={closeConfirmOpen}
        onClose={() => !closingTicket && setCloseConfirmOpen(false)}
        onConfirm={handleConfirmCloseTicket}
        tone="accent"
        title={
          isStaffMode
            ? t("support:drawer.closeStaffConfirmTitle")
            : t("support:drawer.closeConfirmTitle")
        }
        description={t("support:drawer.closeConfirmDesc")}
        confirmLabel={
          isStaffMode
            ? t("support:drawer.closeStaffConfirmLabel")
            : t("support:drawer.closeConfirmLabel")
        }
        loading={closingTicket}
        details={ticket && <strong>{ticket.ticketCode} — {ticket.subject}</strong>}
      />
    </Drawer>
  );
}
