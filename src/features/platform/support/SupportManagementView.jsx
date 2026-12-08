import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, MessageCircle, RefreshCcw, UserCheck, Wifi } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../../../api";
import { getErrorMessage } from "../../../api/errors";
import { useAuth } from "../../../contexts/AuthContext";
import { useToast } from "../../../contexts/ToastContext";
import {
  createSupportSocket,
  dispatchSupportUnreadChanged,
  SUPPORT_UNREAD_CHANGED_EVENT,
} from "../../../realtime/supportSocket";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  Pagination,
  RoleBadge,
  SearchInput,
  Select,
  Tabs,
} from "../../../shared/ui";
import TicketDetailDrawer from "./TicketDetailDrawer";
import {
  formatSupportDateTime,
  getTicketCategoryMeta,
  getTicketCategoryOptions,
  getTicketPriorityMeta,
  getTicketPriorityOptions,
  getTicketStatusMeta,
  getTicketStatusTabs,
  TICKET_CHANNEL_META,
} from "./supportConfig";

const PAGE_SIZE = 20;

export default function SupportManagementView({
  eyebrow,
  title,
  description,
}) {
  const { t, i18n } = useTranslation(["support", "common"]);
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  const resolvedEyebrow = eyebrow || t("support:queue.eyebrow");
  const resolvedTitle = title || t("support:queue.title");
  const resolvedDesc = description || t("support:queue.subtitle");

  const [tickets, setTickets] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [wsStatus, setWsStatus] = useState("idle");

  const [channelFilter, setChannelFilter] = useState("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [assignedFilter, setAssignedFilter] = useState("all");
  const [searchDraft, setSearchDraft] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [claimingId, setClaimingId] = useState(null);
  const { role } = useAuth();
  const { showToast } = useToast();
  const socketRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchDraft.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);

  const refreshUnread = useCallback(async () => {
    if (typeof api?.support?.unreadSummary !== "function") return;
    try {
      const summary = await api.support.unreadSummary();
      setUnreadTotal(Number(summary?.unreadMessages ?? 0));
    } catch {
      // Ignore silent badge refresh failure.
    }
  }, []);

  const loadTickets = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      const result = await api.support.listAll({
        ...(channelFilter !== "all" ? { channel: channelFilter } : {}),
        ...(unreadOnly ? { unreadOnly: true } : {}),
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
        ...(categoryFilter !== "all" ? { category: categoryFilter } : {}),
        ...(priorityFilter !== "all" ? { priority: priorityFilter } : {}),
        ...(assignedFilter !== "all" ? { assigned: assignedFilter } : {}),
        ...(searchQuery ? { q: searchQuery } : {}),
        page,
        limit: PAGE_SIZE,
      });
      setTickets(result.data ?? []);
      setMeta(result.meta ?? null);
      setStatus("success");
      void refreshUnread();
    } catch (loadError) {
      setError(getErrorMessage(loadError));
      setStatus("error");
    }
  }, [assignedFilter, categoryFilter, channelFilter, page, priorityFilter, refreshUnread, searchQuery, statusFilter, unreadOnly]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    const handleUnread = () => refreshUnread();
    window.addEventListener(SUPPORT_UNREAD_CHANGED_EVENT, handleUnread);

    const socket = createSupportSocket({
      onStatusChange: setWsStatus,
      onMessageCreated: ({ ticket }) => {
        void refreshUnread();
        if (ticket) {
          setTickets((prev) => {
            const idx = prev.findIndex((item) => item.id === ticket.id);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = { ...copy[idx], ...ticket };
              return copy;
            }
            return page === 1 && !searchQuery ? [ticket, ...prev] : prev;
          });
        }
      },
      onTicketUpdated: ({ ticket }) => {
        if (!ticket) return;
        setTickets((prev) =>
          prev.map((item) => (item.id === ticket.id ? { ...item, ...ticket } : item)),
        );
      },
    });
    socketRef.current = socket;

    return () => {
      window.removeEventListener(SUPPORT_UNREAD_CHANGED_EVENT, handleUnread);
      socket.close();
      socketRef.current = null;
    };
  }, [page, refreshUnread, searchQuery]);

  const quickClaim = async (ticket, event) => {
    event.stopPropagation();
    if (claimingId) return;
    setClaimingId(ticket.id);
    try {
      const updated = await api.support.claim(ticket.id);
      showToast(t("support:drawer.claimToast", { code: updated.ticketCode }));
      setSelectedTicketId(updated.id);
      dispatchSupportUnreadChanged();
      await loadTickets();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setClaimingId(null);
    }
  };

  const columns = [
    {
      key: "ticket",
      label: isEn ? "Request" : "Yêu cầu",
      render: (ticket) => {
        const chMeta = TICKET_CHANNEL_META[ticket.channel] ?? TICKET_CHANNEL_META.TICKET;
        return (
          <div className="user-cell__copy">
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <code>{ticket.ticketCode}</code>
              <Badge tone={chMeta.tone}>{isEn ? chMeta.enLabel : chMeta.label}</Badge>
              {ticket.unreadCount > 0 && (
                <Badge tone="danger" dot>
                  {t("support:queue.unreadTag", { count: ticket.unreadCount })}
                </Badge>
              )}
              {ticket.bookingCode && <Badge tone="neutral">{ticket.bookingCode}</Badge>}
            </div>
            <strong>{ticket.subject}</strong>
            {ticket.lastMessagePreview && (
              <small style={{ opacity: 0.8 }}>{ticket.lastMessagePreview}</small>
            )}
          </div>
        );
      },
    },
    {
      key: "customer",
      label: t("support:drawer.customer"),
      render: (ticket) => (
        <div className="user-cell__copy">
          <strong>{ticket.customerName || t("support:drawer.customer")}</strong>
          <small>{ticket.customerEmail || "—"}</small>
        </div>
      ),
    },
    {
      key: "category",
      label: `${t("support:queue.filterCategory")} & ${t("support:queue.filterPriority")}`,
      render: (ticket) => {
        const cat = getTicketCategoryMeta(ticket.category, i18n.language);
        const pri = getTicketPriorityMeta(ticket.priority, i18n.language);
        return (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <Badge tone={cat.tone}>{cat.label}</Badge>
            <Badge tone={pri.tone}>{pri.label}</Badge>
          </div>
        );
      },
    },
    {
      key: "status",
      label: t("support:queue.filterStatus"),
      render: (ticket) => {
        const st = getTicketStatusMeta(ticket.status, i18n.language);
        return <Badge tone={st.tone} dot>{st.shortLabel}</Badge>;
      },
    },
    {
      key: "assignee",
      label: t("support:drawer.assignee"),
      render: (ticket) => (
        <div className="user-cell__copy">
          <span>{ticket.assignedToName || t("support:queue.unassigned")}</span>
          <small>{formatSupportDateTime(ticket.lastMessageAt || ticket.updatedAt || ticket.createdAt, i18n.language)}</small>
        </div>
      ),
    },
    {
      key: "actions",
      label: isEn ? "Actions" : "Thao tác",
      align: "right",
      render: (ticket) => (
        <div className="row-actions">
          {ticket.status === "OPEN" && (
            <Button
              size="sm"
              variant="accent"
              loading={claimingId === ticket.id}
              onClick={(e) => quickClaim(ticket, e)}
              leftIcon={<UserCheck size={14} />}
            >
              {t("support:queue.claim")}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedTicketId(ticket.id);
            }}
            leftIcon={<Eye size={14} />}
          >
            {t("support:queue.viewDrawer")} ({ticket.messageCount ?? 0})
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="admin-page platform-stack">
      <PageHeader
        eyebrow={resolvedEyebrow}
        title={resolvedTitle}
        description={resolvedDesc}
        meta={(
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <RoleBadge role={role} showApiCode />
            {wsStatus === "connected" && (
              <Badge tone="success" dot>
                <Wifi size={12} aria-hidden="true" style={{ marginRight: 4 }} />
                {t("support:liveChat.connectionConnected")}
              </Badge>
            )}
          </div>
        )}
        actions={(
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button
              variant={unreadOnly ? "accent" : "outline"}
              size="sm"
              onClick={() => {
                setUnreadOnly((prev) => !prev);
                setPage(1);
              }}
              leftIcon={<MessageCircle size={15} aria-hidden="true" />}
            >
              {t("support:queue.unreadOnly", { count: unreadTotal })}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={loadTickets}
              leftIcon={<RefreshCcw size={15} aria-hidden="true" />}
            >
              {t("common:app.refresh")}
            </Button>
          </div>
        )}
      />

      <div className="filter-bar">
        <Tabs
          items={getTicketStatusTabs(i18n.language)}
          value={statusFilter}
          onChange={(next) => {
            setStatusFilter(next);
            setPage(1);
          }}
          ariaLabel={t("support:queue.filterStatus")}
        />
        <div className="filter-bar__control">
          <Select
            aria-label={t("support:queue.filterChannel")}
            value={channelFilter}
            onChange={(e) => {
              setChannelFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: "all", label: t("common:app.all") },
              { value: "LIVE_CHAT", label: "Live Chat" },
              { value: "TICKET", label: "Ticket" },
            ]}
          />
        </div>
        <div className="filter-bar__control">
          <Select
            aria-label={t("support:queue.filterCategory")}
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            options={[{ value: "all", label: t("common:app.all") }, ...getTicketCategoryOptions(i18n.language)]}
          />
        </div>
        <div className="filter-bar__control">
          <Select
            aria-label={t("support:queue.filterPriority")}
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            options={[{ value: "all", label: t("common:app.all") }, ...getTicketPriorityOptions(i18n.language)]}
          />
        </div>
        <div className="filter-bar__control">
          <Select
            aria-label={t("support:queue.filterAssigned")}
            value={assignedFilter}
            onChange={(e) => {
              setAssignedFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: "all", label: t("support:queue.assignedAll") },
              { value: "unassigned", label: t("support:queue.assignedUnassigned") },
              { value: "mine", label: t("support:queue.assignedMine") },
            ]}
          />
        </div>
        <div className="filter-bar__search">
          <SearchInput
            aria-label={t("support:queue.searchPlaceholder")}
            placeholder={t("support:queue.searchPlaceholder")}
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            onClear={() => setSearchDraft("")}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={tickets}
        loading={status === "loading"}
        error={status === "error" ? error : ""}
        onRetry={loadTickets}
        onRowClick={(ticket) => setSelectedTicketId(ticket.id)}
        caption={t("support:queue.title")}
        emptyTitle={t("support:queue.emptyTitle")}
        emptyMessage={t("support:queue.emptyDesc")}
      />

      <Pagination
        page={page}
        limit={PAGE_SIZE}
        total={meta?.total ?? null}
        itemCount={tickets.length}
        onPageChange={setPage}
      />

      <TicketDetailDrawer
        ticketId={selectedTicketId}
        open={Boolean(selectedTicketId)}
        onClose={() => setSelectedTicketId(null)}
        mode="staff"
        socket={socketRef.current}
        onUpdated={loadTickets}
      />
    </div>
  );
}
