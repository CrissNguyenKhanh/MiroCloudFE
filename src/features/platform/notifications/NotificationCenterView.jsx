import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  CalendarCheck2,
  CheckCheck,
  CircleX,
  RefreshCcw,
  Sparkles,
} from "lucide-react";
import { Link, useInRouterContext } from "react-router-dom";
import { api } from "../../../api";
import { getErrorMessage } from "../../../api/errors";
import { useAuth, useOptionalAuth } from "../../../contexts/AuthContext";
import { useToast } from "../../../contexts/ToastContext";
import {
  dispatchNotificationsChanged,
  NOTIFICATION_CREATED_EVENT,
} from "../../../realtime/notificationSocket";
import { hasPermission, PERMISSIONS, ROLES } from "../../../shared/auth/rbac";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Pagination,
  Select,
  Tabs,
} from "../../../shared/ui";

const PAGE_SIZE = 20;

const typeIcons = {
  booking_created: CalendarCheck2,
  booking_confirmed: CalendarCheck2,
  booking_cancelled: CircleX,
  welcome: Sparkles,
};

const typeToneStyles = {
  booking_created: { background: "var(--cs-success-bg)", color: "var(--cs-success)" },
  booking_confirmed: { background: "var(--cs-success-bg)", color: "var(--cs-success)" },
  booking_cancelled: { background: "var(--cs-danger-bg)", color: "var(--cs-danger)" },
  welcome: { background: "var(--cs-gold-100)", color: "var(--cs-gold-600)" },
};

const STATUS_TABS = [
  { value: "all", label: "Tất cả" },
  { value: "unread", label: "Chưa đọc" },
  { value: "read", label: "Đã đọc" },
];

const TYPE_OPTIONS = [
  { value: "all", label: "Mọi loại thông báo" },
  { value: "BOOKING_CREATED", label: "Đặt phòng mới" },
  { value: "BOOKING_CANCELLED", label: "Hủy đặt phòng" },
  { value: "WELCOME", label: "Chào mừng" },
];

function formatTimestamp(value) {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date(value));
  } catch {
    return "";
  }
}

function resolveNotificationTarget(notification, { isAdmin, role, hasPermissionFn }) {
  const bookingId = notification?.payload?.bookingId;
  if (!bookingId) return null;
  if (isAdmin || role === ROLES.ADMIN) {
    return { to: "/admin/bookings", label: "Mở quản lý booking" };
  }
  if (hasPermissionFn?.(PERMISSIONS.BOOKINGS_READ_OWN)) {
    return { to: `/booking/success/${encodeURIComponent(bookingId)}`, label: "Xem chi tiết đơn" };
  }
  return null;
}

export default function NotificationCenterView({
  mode = "customer",
  eyebrow = "Cập nhật mới nhất",
  loadingLabel = "Đang tải thông báo…",
  emptyTitle = "Chưa có thông báo",
  emptyMessage = "Các xác nhận đặt hoặc hủy phòng sẽ xuất hiện tại đây.",
  allReadText = "Bạn đã xem hết các thông báo.",
  unreadText = (count) => `Bạn có ${count} thông báo chưa đọc.`,
}) {
  const isAdminMode = mode === "admin";
  const inRouter = useInRouterContext();
  const auth = useOptionalAuth();
  const role = auth?.role ?? null;
  const hasPerm = auth?.hasPermission;
  const [notifications, setNotifications] = useState([]);
  const [meta, setMeta] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const loadRequestRef = useRef(0);
  const { showToast } = useToast();

  const loadNotifications = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++loadRequestRef.current;
      if (!silent) {
        setStatus("loading");
        setError("");
      }
      try {
        const filters = {
          status: statusFilter,
          ...(typeFilter !== "all" ? { type: typeFilter } : {}),
          page,
          limit: PAGE_SIZE,
        };
        const result = await api.notifications.mine(filters);
        if (requestId !== loadRequestRef.current) return;
        setNotifications(result.data ?? []);
        setMeta(result.meta ?? null);
        setStatus("success");
      } catch (loadError) {
        if (requestId !== loadRequestRef.current || silent) return;
        setError(getErrorMessage(loadError));
        setStatus("error");
      }
    },
    [page, statusFilter, typeFilter],
  );

  useEffect(() => {
    loadNotifications();
    return () => {
      loadRequestRef.current += 1;
    };
  }, [loadNotifications]);

  useEffect(() => {
    const handleNotificationCreated = () => loadNotifications({ silent: true });
    window.addEventListener(NOTIFICATION_CREATED_EVENT, handleNotificationCreated);
    return () =>
      window.removeEventListener(NOTIFICATION_CREATED_EVENT, handleNotificationCreated);
  }, [loadNotifications]);

  const markRead = async (id) => {
    if (pendingIds.has(id)) return;
    setPendingIds((current) => new Set(current).add(id));
    try {
      const updated = await api.notifications.markRead(id);
      setNotifications((current) => {
        if (statusFilter === "unread") {
          return current.filter((item) => item.id !== id);
        }
        return current.map((item) => (item.id === id ? updated : item));
      });
      setMeta((current) =>
        current && typeof current.unreadCount === "number"
          ? { ...current, unreadCount: Math.max(0, current.unreadCount - 1) }
          : current,
      );
      dispatchNotificationsChanged();
    } catch (updateError) {
      showToast(getErrorMessage(updateError), "error");
    } finally {
      setPendingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  };

  const markAllRead = async () => {
    setUpdating(true);
    try {
      const result = await api.notifications.markAllRead();
      if (Array.isArray(result?.data)) {
        setNotifications(result.data);
      } else if (statusFilter === "unread") {
        setNotifications([]);
      } else {
        setNotifications((current) =>
          current.map((item) => ({ ...item, read: true })),
        );
      }
      setMeta((current) =>
        current ? { ...current, unreadCount: 0 } : current,
      );
      dispatchNotificationsChanged();
      if (result?.failedCount > 0) {
        showToast(
          `Đã cập nhật ${result.updatedCount}/${result.attemptedCount} thông báo; ${result.failedCount} thông báo chưa hoàn tất.`,
          "error",
        );
      } else {
        showToast("Đã đánh dấu tất cả thông báo là đã đọc.");
      }
    } catch (updateError) {
      showToast(getErrorMessage(updateError), "error");
      await loadNotifications();
    } finally {
      setUpdating(false);
    }
  };

  const unreadCount =
    typeof meta?.unreadCount === "number"
      ? meta.unreadCount
      : notifications.filter((item) => !item.read).length;

  const listContent = (
    <div className="platform-stack">
      <div className="filter-bar">
        <Tabs
          items={STATUS_TABS}
          value={statusFilter}
          onChange={(next) => {
            setStatusFilter(next);
            setPage(1);
          }}
          ariaLabel="Lọc trạng thái thông báo"
        />
        <div className="filter-bar__control" style={{ marginLeft: "auto" }}>
          <Select
            aria-label="Lọc loại thông báo"
            value={typeFilter}
            onChange={(event) => {
              setTypeFilter(event.target.value);
              setPage(1);
            }}
            options={TYPE_OPTIONS}
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => loadNotifications()}
          leftIcon={<RefreshCcw size={15} aria-hidden="true" />}
        >
          Làm mới
        </Button>
      </div>

      {status === "loading" && <LoadingState label={loadingLabel} />}
      {status === "error" && (
        <ErrorState message={error} onRetry={loadNotifications} />
      )}
      {status === "success" && notifications.length === 0 && (
        <EmptyState
          title={emptyTitle}
          message={
            statusFilter !== "all" || typeFilter !== "all"
              ? "Không có thông báo nào khớp bộ lọc đang chọn."
              : emptyMessage
          }
        />
      )}
      {status === "success" && notifications.length > 0 && (
        <>
          <div className="notification-list">
            {notifications.map((notification) => {
              const Icon = typeIcons[notification.type] ?? Bell;
              const iconStyle = typeToneStyles[notification.type];
              const target = resolveNotificationTarget(notification, {
                isAdmin: isAdminMode,
                role,
                hasPermissionFn: hasPerm ?? ((p) => hasPermission(role, p)),
              });

              return (
                <div
                  key={notification.id}
                  style={{ display: "grid", gap: 6 }}
                >
                  <button
                    type="button"
                    className={`notification-item${notification.read ? "" : " notification-item--unread"}`}
                    onClick={() => !notification.read && markRead(notification.id)}
                    disabled={pendingIds.has(notification.id)}
                    aria-label={`${notification.title}${
                      notification.read
                        ? ", đã đọc"
                        : ", chưa đọc. Nhấn để đánh dấu đã đọc"
                    }`}
                  >
                    <span className="notification-item__icon" style={iconStyle}>
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span className="notification-item__body">
                      <span className="notification-item__top">
                        <strong>{notification.title}</strong>
                        <time>{formatTimestamp(notification.createdAt)}</time>
                      </span>
                      <span>{notification.message}</span>
                    </span>
                    {!notification.read && <i aria-label="Chưa đọc" />}
                  </button>
                  {target && inRouter && (
                    <div style={{ paddingLeft: 12 }}>
                      <Link className="text-link" style={{ fontSize: "0.78rem" }} to={target.to}>
                        {target.label} <ArrowUpRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <Pagination
            page={page}
            limit={PAGE_SIZE}
            total={meta?.total ?? null}
            itemCount={notifications.length}
            onPageChange={setPage}
            ariaLabel="Phân trang thông báo"
          />
        </>
      )}
    </div>
  );

  if (isAdminMode) {
    return (
      <div className="admin-page">
        <header className="admin-page__header">
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h1>Thông báo</h1>
            <p>{unreadCount ? unreadText(unreadCount) : allReadText}</p>
          </div>
          {unreadCount > 0 && (
            <button
              className="button button--outline"
              type="button"
              onClick={markAllRead}
              disabled={updating}
            >
              <CheckCheck size={17} aria-hidden="true" />{" "}
              {updating ? "Đang cập nhật…" : "Đánh dấu tất cả đã đọc"}
            </button>
          )}
        </header>

        <section
          className="admin-panel admin-notifications-panel"
          aria-label="Danh sách thông báo quản trị"
        >
          {listContent}
        </section>
      </div>
    );
  }

  return (
    <div className="page page--soft account-page">
      <section className="account-page__hero">
        <div className="container account-page__hero-row">
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h1>Thông báo</h1>
            <p>{unreadCount ? unreadText(unreadCount) : allReadText}</p>
          </div>
          {unreadCount > 0 && (
            <button
              className="button button--outline"
              type="button"
              onClick={markAllRead}
              disabled={updating}
            >
              <CheckCheck size={17} aria-hidden="true" />{" "}
              {updating ? "Đang cập nhật…" : "Đánh dấu tất cả đã đọc"}
            </button>
          )}
        </div>
      </section>
      <section className="section account-page__content">
        <div className="container container--narrow">{listContent}</div>
      </section>
    </div>
  );
}
