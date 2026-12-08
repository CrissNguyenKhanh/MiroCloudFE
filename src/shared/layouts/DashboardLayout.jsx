import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  KeyRound,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  UserRound,
} from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../../api";
import { getErrorMessage } from "../../api/errors";
import { getApiSession } from "../../api/session";
import Brand from "../../components/common/Brand";
import LanguageSwitcher from "../../components/common/LanguageSwitcher";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import NotificationDropdown from "../../features/platform/notifications/NotificationDropdown";
import {
  createNotificationSocket,
  dispatchNotificationsChanged,
  NOTIFICATION_CREATED_EVENT,
  NOTIFICATIONS_CHANGED_EVENT,
} from "../../realtime/notificationSocket";
import { getDefaultRouteForRole, getRoleMeta, normalizeRole, ROLES } from "../auth/rbac";
import { getDashboardNavGroups, resolveDashboardMeta } from "../config/navigation";
import { Avatar, Breadcrumb, Drawer, Dropdown, IconButton, RoleBadge } from "../ui";

const NOTIFICATION_POLL_INTERVAL_MS = 60_000;

export default function DashboardLayout({
  portalTitle,
  navAriaLabel,
}) {
  const { t } = useTranslation("common");
  const resolvedPortalTitle = portalTitle || t("portals.adminTitle");
  const resolvedNavAriaLabel = navAriaLabel || t("portals.adminNavAria");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [markingAll, setMarkingAll] = useState(false);
  const { user, role, isAuthenticated, isAdmin, logout } = useAuth();
  const effectiveRole = role ?? (isAdmin ? ROLES.ADMIN : normalizeRole(user?.role));
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const toastedNotificationIdsRef = useRef(new Set());

  const navGroups = useMemo(() => getDashboardNavGroups(effectiveRole), [effectiveRole]);
  const roleMeta = getRoleMeta(effectiveRole);
  const currentMeta = resolveDashboardMeta(location.pathname);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  const refreshNotifications = useCallback(async (signal) => {
    if (!isAuthenticated || !getApiSession().accessToken) return;
    try {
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

      if (
        signal?.notification_id &&
        !toastedNotificationIdsRef.current.has(signal.notification_id)
      ) {
        const notification = items.find(
          (item) => item.id === signal.notification_id,
        );
        if (notification) {
          toastedNotificationIdsRef.current.add(signal.notification_id);
          showToast(notification.title, "info");
        }
      }
    } catch {
      // Polling and realtime refreshes are silent fallbacks.
    }
  }, [isAuthenticated, showToast]);

  useEffect(() => {
    if (!isAuthenticated || !getApiSession().accessToken) {
      setUnreadCount(0);
      setRecentNotifications([]);
      return undefined;
    }

    let active = true;
    toastedNotificationIdsRef.current = new Set();

    const safeRefresh = async (signal) => {
      if (!active) return;
      await refreshNotifications(signal);
    };

    const handleNotificationCreated = (message) => {
      window.dispatchEvent(
        new CustomEvent(NOTIFICATION_CREATED_EVENT, { detail: message }),
      );
      return safeRefresh(message);
    };
    const handleNotificationsChanged = () => safeRefresh();

    safeRefresh();
    const intervalId = window.setInterval(safeRefresh, NOTIFICATION_POLL_INTERVAL_MS);
    const socket = createNotificationSocket({
      audience: isAdmin ? "ADMIN" : "USER",
      onNotification: handleNotificationCreated,
    });
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, handleNotificationsChanged);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener(
        NOTIFICATIONS_CHANGED_EVENT,
        handleNotificationsChanged,
      );
      socket.close();
    };
  }, [isAdmin, isAuthenticated, refreshNotifications, user?.id]);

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

  const signOut = () => {
    navigate("/", { replace: true });
    logout();
  };

  const routeLabel = (item) =>
    t(`navRoutes.${item.to}`, { defaultValue: item.label });

  const renderNavGroups = (onNavigate) => (
    <nav className="dash-sidebar__nav" aria-label={resolvedNavAriaLabel}>
      {navGroups.map((group) => (
        <div className="dash-sidebar__group" key={group.id}>
          <span className="dash-sidebar__group-label">
            {t(`navGroups.${group.id}`, { defaultValue: group.label })}
          </span>
          {group.items.map((item) => {
            const Icon = item.icon;
            const label = routeLabel(item);
            const showBadge =
              item.badgeKey === "unreadNotifications" && unreadCount > 0;
            return (
              <NavLink
                key={item.to}
                end={item.end}
                to={item.to}
                onClick={onNavigate}
                title={collapsed ? label : undefined}
                className={({ isActive }) =>
                  `dash-nav-link${isActive ? " dash-nav-link--active" : ""}`
                }
              >
                <Icon aria-hidden="true" />
                <span className="dash-nav-link__label">{label}</span>
                {showBadge && (
                  <span className="admin-notification-badge" aria-hidden="true">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const rootHome = getDefaultRouteForRole(effectiveRole);
  const translatedRoleLabel = roleMeta
    ? t(`roles.${roleMeta.key}`, { defaultValue: roleMeta.label })
    : t("portals.internalAccount");
  const currentTitle = currentMeta
    ? t(`navRoutes.${currentMeta.to}`, { defaultValue: currentMeta.label })
    : resolvedPortalTitle;
  const breadcrumbs = [
    { label: translatedRoleLabel || "Portal", to: rootHome },
    ...(currentMeta && currentMeta.to !== rootHome
      ? [{ label: currentTitle }]
      : []),
  ];

  return (
    <div className={`dash-shell${collapsed ? " dash-shell--collapsed" : ""}`}>
      <aside className="dash-sidebar">
        <div className="dash-sidebar__head">
          <Brand light />
          <button
            type="button"
            className="dash-sidebar__collapse-btn"
            aria-label={collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
            onClick={() => setCollapsed((current) => !current)}
          >
            {collapsed ? (
              <PanelLeftOpen size={16} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={16} aria-hidden="true" />
            )}
          </button>
        </div>

        {renderNavGroups()}

        <div className="dash-sidebar__footer">
          <div className="dash-sidebar__user">
            <Avatar
              src={user?.avatarUrl}
              name={user?.fullName}
              email={user?.email}
              size="sm"
            />
            <div className="dash-sidebar__user-copy">
              <strong>{user?.fullName || user?.email}</strong>
              <small>{translatedRoleLabel}</small>
            </div>
          </div>
          <NavLink className="dash-sidebar__action" to="/">
            <ChevronLeft size={16} aria-hidden="true" />
            <span className="dash-nav-link__label">{t("app.backToGuestSite")}</span>
          </NavLink>
          <button type="button" className="dash-sidebar__action" onClick={signOut}>
            <LogOut size={16} aria-hidden="true" />
            <span className="dash-nav-link__label">{t("nav.logout")}</span>
          </button>
        </div>
      </aside>

      <div className="dash-main">
        <header className="dash-topbar">
          <div className="dash-topbar__left">
            <IconButton
              label={t("nav.openSidebar")}
              variant="outline"
              className="dash-topbar__menu-btn"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={18} aria-hidden="true" />
            </IconButton>
            <div className="dash-topbar__title">
              <Breadcrumb items={breadcrumbs} />
              <strong>{currentTitle}</strong>
            </div>
          </div>

          <div className="dash-topbar__right">
            <LanguageSwitcher compact />
            <RoleBadge role={effectiveRole} />
            <NotificationDropdown
              unreadCount={unreadCount}
              notifications={recentNotifications}
              onMarkRead={handleMarkRead}
              onMarkAllRead={handleMarkAllRead}
              busy={markingAll}
              viewAllTo={effectiveRole === ROLES.ADMIN ? "/admin/notifications" : "/notifications"}
            />

            <Dropdown
              open={userMenuOpen}
              onClose={() => setUserMenuOpen(false)}
              trigger={(
                <button
                  type="button"
                  className="account-menu__trigger"
                  aria-expanded={userMenuOpen}
                  aria-label={t("nav.accountMenuAria")}
                  onClick={() => setUserMenuOpen((current) => !current)}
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
              )}
              menuClassName="account-menu__popover"
            >
              <div className="account-menu__summary">
                <strong>{user?.fullName || t("portals.internalAccount")}</strong>
                <span>{user?.email}</span>
              </div>
              <NavLink to="/account" onClick={() => setUserMenuOpen(false)}>
                <UserRound size={16} aria-hidden="true" /> {t("nav.profile")}
              </NavLink>
              <NavLink to="/account/security" onClick={() => setUserMenuOpen(false)}>
                <KeyRound size={16} aria-hidden="true" /> {t("navRoutes./account/security")}
              </NavLink>
              <NavLink to="/" onClick={() => setUserMenuOpen(false)}>
                <ChevronLeft size={16} aria-hidden="true" /> {t("app.backToGuestSite")}
              </NavLink>
              <button type="button" onClick={signOut}>
                <LogOut size={16} aria-hidden="true" /> {t("nav.logout")}
              </button>
            </Dropdown>
          </div>
        </header>

        <main className="dash-content">
          <Outlet />
        </main>
      </div>

      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        side="left"
        size="sm"
        title="CloudStay Portal"
        eyebrow={translatedRoleLabel}
        closeLabel={t("nav.closeSidebar")}
        className="dash-mobile-drawer"
      >
        {renderNavGroups(() => setMobileOpen(false))}
        <div className="dash-sidebar__footer" style={{ marginTop: 24 }}>
          <div className="dash-sidebar__user">
            <Avatar
              src={user?.avatarUrl}
              name={user?.fullName}
              email={user?.email}
              size="sm"
            />
            <div className="dash-sidebar__user-copy" style={{ display: "grid" }}>
              <strong>{user?.fullName || user?.email}</strong>
              <small>{translatedRoleLabel}</small>
            </div>
          </div>
          <NavLink
            className="dash-sidebar__action"
            to="/"
            onClick={() => setMobileOpen(false)}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span>{t("app.backToGuestSite")}</span>
          </NavLink>
          <button
            type="button"
            className="dash-sidebar__action"
            onClick={() => {
              setMobileOpen(false);
              signOut();
            }}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>{t("nav.logout")}</span>
          </button>
        </div>
      </Drawer>
    </div>
  );
}
