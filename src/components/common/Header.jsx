import { useCallback, useEffect, useState } from "react";
import {
  Award,
  Bell,
  Building2,
  CalendarCheck2,
  ChevronDown,
  ConciergeBell,
  Headset,
  Heart,
  LogOut,
  Menu,
  Receipt,
  ShieldCheck,
  Star,
  UserRound,
  Eye,
  X,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../../api";
import { getErrorMessage } from "../../api/errors";
import { useAuth } from "../../contexts/AuthContext";
import { canReadOwnInvoices } from "../invoices/invoiceFormat";
import { canReadMembership } from "../membership/access";
import { canViewOwnOrders } from "../services/orderManagement";
import { useToast } from "../../contexts/ToastContext";
import NotificationDropdown from "../../features/platform/notifications/NotificationDropdown";
import {
  createNotificationSocket,
  dispatchNotificationsChanged,
  NOTIFICATION_CREATED_EVENT,
  NOTIFICATIONS_CHANGED_EVENT,
} from "../../realtime/notificationSocket";
import { getDefaultRouteForRole, ROLES } from "../../shared/auth/rbac";
import { Avatar } from "../../shared/ui";
import Brand from "./Brand";
import LanguageSwitcher from "./LanguageSwitcher";

const NOTIFICATION_POLL_INTERVAL_MS = 60_000;

const navItems = [
  { to: "/", key: "home", end: true },
  { to: "/rooms", key: "rooms" },
  { to: "/services", key: "services" },
  { to: "/promotions", key: "promotions" },
  { to: "/help", key: "help" },
  { to: "/bookings", key: "myBookings", protected: true },
  { to: "/notifications", key: "notifications", protected: true },
];

export default function Header() {
  const { t } = useTranslation("common");
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [markingAll, setMarkingAll] = useState(false);
  const { user, role, isAuthenticated, isAdmin, isStaff, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const fetchHeaderNotifications = useCallback(async (signal) => {
    const hasUnreadEndpoint = typeof api?.notifications?.unreadCount === "function";
    const [listResult, countResult] = await Promise.all([
      api.notifications.mine({ limit: 8 }),
      hasUnreadEndpoint ? api.notifications.unreadCount().catch(() => null) : Promise.resolve(null),
    ]);
    const items = listResult?.data ?? [];
    setRecentNotifications(items);

    const resolvedUnread =
      typeof countResult === "number"
        ? countResult
        : typeof listResult?.meta?.unreadCount === "number"
          ? listResult.meta.unreadCount
          : items.filter((notification) => notification.read === false).length;
    setUnreadCount(resolvedUnread);

    if (signal?.event_type === "BOOKING_CANCELLED") {
      const notification = items.find(
        (item) => item.id === signal.notification_id,
      );
      const cancelledBy = notification?.payload?.cancelledBy;
      if (
        typeof cancelledBy === "string" &&
        cancelledBy.toUpperCase() === "ADMIN"
      ) {
        showToast(t("notifications.adminCancelledBookingToast"), "info");
      }
    }
  }, [showToast, t]);

  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      setRecentNotifications([]);
      return undefined;
    }

    let active = true;
    setUnreadCount(0);

    const refreshNotifications = async (signal) => {
      try {
        if (!active) return;
        await fetchHeaderNotifications(signal);
      } catch {
        // Header polling is best-effort. Keep the current count and avoid noisy toasts.
      }
    };

    const handleNotificationCreated = (message) => {
      window.dispatchEvent(
        new CustomEvent(NOTIFICATION_CREATED_EVENT, { detail: message }),
      );
      return refreshNotifications(message);
    };
    const handleNotificationsChanged = () => refreshNotifications();

    refreshNotifications();
    const intervalId = window.setInterval(
      refreshNotifications,
      NOTIFICATION_POLL_INTERVAL_MS,
    );
    const socket = createNotificationSocket({
      onNotification: handleNotificationCreated,
    });
    window.addEventListener(
      NOTIFICATIONS_CHANGED_EVENT,
      handleNotificationsChanged,
    );

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener(
        NOTIFICATIONS_CHANGED_EVENT,
        handleNotificationsChanged,
      );
      socket.close();
    };
  }, [fetchHeaderNotifications, isAuthenticated, user?.id]);

  useEffect(() => {
    if (!menuOpen && !accountOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [accountOpen, menuOpen]);

  const closeMenus = () => {
    setMenuOpen(false);
    setAccountOpen(false);
  };

  const handleLogout = () => {
    closeMenus();
    navigate("/", { replace: true });
    logout();
  };

  const handleMarkRead = async (id) => {
    if (typeof api?.notifications?.markRead !== "function") return;
    try {
      const updated = await api.notifications.markRead(id);
      setRecentNotifications((current) =>
        current.map((item) => (item.id === id ? updated : item)),
      );
      setUnreadCount((current) => Math.max(0, current - 1));
      dispatchNotificationsChanged();
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    }
  };

  const handleMarkAllRead = async () => {
    if (typeof api?.notifications?.markAllRead !== "function") return;
    setMarkingAll(true);
    try {
      await api.notifications.markAllRead();
      setRecentNotifications((current) =>
        current.map((item) => ({ ...item, read: true })),
      );
      setUnreadCount(0);
      dispatchNotificationsChanged();
      showToast(t("notifications.markAllReadSuccess"));
    } catch (error) {
      showToast(getErrorMessage(error), "error");
    } finally {
      setMarkingAll(false);
    }
  };

  const portalTarget = isAdmin
    ? { to: "/admin", label: t("portals.admin") }
    : isStaff
      ? { to: getDefaultRouteForRole(role), label: t("portals.workPortal") }
      : null;

  return (
    <header className="site-header">
      <div className="container header__inner">
        <Brand />
        <button
          className="icon-button header__menu-button"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? t("nav.closeMenu") : t("nav.openMenu")}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>

        <nav
          id="primary-navigation"
          className={`header__nav${menuOpen ? " header__nav--open" : ""}`}
          aria-label={t("nav.primaryAria")}
        >
          {navItems.map((item) => {
            if (item.protected && !isAuthenticated) return null;
            if (item.allowed && !item.allowed(user?.role)) return null;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={closeMenus}
                className={({ isActive }) => {
                  const badgeClass =
                    item.to === "/notifications" ? " nav-link--with-badge" : "";
                  return `${isActive ? "nav-link nav-link--active" : "nav-link"}${badgeClass}`;
                }}
              >
                <span>{t(`nav.${item.key}`)}</span>
                {item.to === "/notifications" && unreadCount > 0 && (
                  <span className="notification-badge" aria-hidden="true">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}

          <LanguageSwitcher compact />

          {isAuthenticated ? (
            <div className="header__actions">
              <NotificationDropdown
                unreadCount={unreadCount}
                notifications={recentNotifications}
                onMarkRead={handleMarkRead}
                onMarkAllRead={handleMarkAllRead}
                busy={markingAll}
                viewAllTo={role === ROLES.ADMIN ? "/admin/notifications" : "/notifications"}
              />

              <div className="account-menu">
                <button
                  type="button"
                  className="account-menu__trigger"
                  aria-expanded={accountOpen}
                  onClick={() => setAccountOpen((open) => !open)}
                >
                  <Avatar
                    src={user?.avatarUrl}
                    name={user?.fullName}
                    email={user?.email}
                    size="sm"
                  />
                  <span className="account-menu__label">
                    {user?.fullName?.split(" ").at(-1) || user?.email}
                  </span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
                {accountOpen && (
                  <div className="account-menu__popover">
                    <div className="account-menu__summary">
                      <strong>{user?.fullName}</strong>
                      <span>{user?.email}</span>
                    </div>
                    <NavLink to="/account" onClick={closeMenus}>
                      <UserRound size={17} /> {t("nav.profile")}
                    </NavLink>
                    <NavLink to="/bookings" onClick={closeMenus}>
                      <CalendarCheck2 size={17} /> {t("nav.myBookings")}
                    </NavLink>
                    {api?.serviceOrders && canViewOwnOrders(role ?? user?.role) && (
                      <NavLink to="/services/orders" onClick={closeMenus}>
                        <ConciergeBell size={17} /> {t("nav.serviceOrders")}
                      </NavLink>
                    )}
                    {api?.membership && canReadMembership(role ?? user?.role) && (
                      <NavLink to="/membership" onClick={closeMenus}>
                        <Award size={17} /> {t("nav.membership")}
                      </NavLink>
                    )}
                    {api?.invoices && canReadOwnInvoices(role ?? user?.role) && (
                      <NavLink to="/invoices" onClick={closeMenus}>
                        <Receipt size={17} /> {t("nav.myInvoices")}
                      </NavLink>
                    )}
                    <NavLink to="/reviews" onClick={closeMenus}>
                      <Star size={17} /> {t("nav.myReviews")}
                    </NavLink>
                    <NavLink to="/wishlist" onClick={closeMenus}>
                      <Heart size={17} /> {t("nav.wishlist")}
                    </NavLink>
                    <NavLink to="/recently-viewed" onClick={closeMenus}>
                      <Eye size={17} /> {t("nav.recentlyViewed")}
                    </NavLink>
                    <NavLink to="/notifications" onClick={closeMenus}>
                      <Bell size={17} /> {t("nav.notifications")}
                    </NavLink>
                    {role === ROLES.CUSTOMER && (
                      <NavLink to="/account/support" onClick={closeMenus}>
                        <Headset size={17} /> {t("nav.mySupport")}
                      </NavLink>
                    )}
                    {portalTarget && (
                      <NavLink to={portalTarget.to} onClick={closeMenus}>
                        <ShieldCheck size={17} /> {portalTarget.label}
                      </NavLink>
                    )}
                    {isAdmin && (
                      <NavLink to="/operations" onClick={closeMenus}>
                        <Building2 size={17} /> {t("portals.operations")}
                      </NavLink>
                    )}
                    <button type="button" onClick={handleLogout}>
                      <LogOut size={17} /> {t("nav.logout")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="header__actions">
              <NavLink
                className="button button--small button--outline"
                to="/register"
                onClick={closeMenus}
              >
                {t("nav.register")}
              </NavLink>
              <NavLink
                className="button button--small button--navy"
                to="/login"
                onClick={closeMenus}
              >
                <UserRound size={16} /> {t("nav.login")}
              </NavLink>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
