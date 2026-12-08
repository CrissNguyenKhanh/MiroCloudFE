import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { formatDateTime } from "../../../i18n/format";
import { Dropdown } from "../../../shared/ui";

export default function NotificationDropdown({
  unreadCount = 0,
  notifications = [],
  onMarkRead,
  onMarkAllRead,
  viewAllTo = "/notifications",
  busy = false,
}) {
  const { t, i18n } = useTranslation("common");
  const [open, setOpen] = useState(false);
  const items = notifications.slice(0, 6);

  return (
    <Dropdown
      open={open}
      onClose={() => setOpen(false)}
      trigger={(
        <button
          type="button"
          className="notif-trigger"
          aria-expanded={open}
          aria-label={t("notifications.bellAria")}
          onClick={() => setOpen((current) => !current)}
        >
          <Bell size={18} aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              className="notif-trigger__badge"
              aria-label={t("notifications.badgeAria", { count: unreadCount })}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      )}
      menuClassName="notif-popover"
    >
      <div className="notif-popover__head">
        <strong>{t("notifications.title")}</strong>
        {unreadCount > 0 && typeof onMarkAllRead === "function" && (
          <button
            type="button"
            className="text-button"
            disabled={busy}
            onClick={() => onMarkAllRead()}
          >
            <CheckCheck size={15} aria-hidden="true" /> {t("notifications.markAllRead")}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="notif-popover__empty">
          {t("notifications.emptyTitle")}
        </div>
      ) : (
        <div className="notif-popover__list">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`notif-popover__item${item.read ? "" : " notif-popover__item--unread"}`}
              onClick={() => {
                if (!item.read) onMarkRead?.(item.id);
              }}
            >
              {!item.read && <span className="notif-popover__dot" aria-hidden="true" />}
              <span className="notif-popover__copy">
                <strong>{item.title}</strong>
                <p>{item.message}</p>
                {item.createdAt && <time>{formatDateTime(item.createdAt, i18n.language)}</time>}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="notif-popover__foot">
        <Link to={viewAllTo} onClick={() => setOpen(false)}>
          {t("notifications.viewAll")}
        </Link>
      </div>
    </Dropdown>
  );
}
