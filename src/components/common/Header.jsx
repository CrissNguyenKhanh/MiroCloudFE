import { useEffect, useState } from "react";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  ShieldCheck,
  Star,
  UserRound,
  X,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { api } from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import { canManagePromotions } from "../bookings/PromotionOptions";
import { canReadOwnInvoices, canReadStaffInvoices } from "../invoices/invoiceFormat";
import { canManageMembership, canReadMembership } from "../membership/access";
import { canManageOrders, canViewOwnOrders } from "../services/orderManagement";
import { canReadRevenue } from "../revenue/access";
import { canAdministerCatalog } from "../services/catalogAdminAccess";
import { useToast } from "../../contexts/ToastContext";
import {
  createNotificationSocket,
  NOTIFICATION_CREATED_EVENT,
  NOTIFICATIONS_CHANGED_EVENT,
} from "../../realtime/notificationSocket";
import Brand from "./Brand";

const NOTIFICATION_POLL_INTERVAL_MS = 60_000;

const navItems = [
  { to: "/", label: "Trang chủ", end: true },
  { to: "/rooms", label: "Phòng" },
  { to: "/services", label: "Dịch vụ" },
  { to: "/bookings", label: "Đơn của tôi", protected: true },
  { to: "/services/orders", label: "Đơn dịch vụ", protected: true, allowed: canViewOwnOrders },
  { to: "/services/manage", label: "Quản lý dịch vụ", protected: true, allowed: canManageOrders },
  { to: "/services/admin", label: "Quản trị danh mục", protected: true, allowed: canAdministerCatalog },
  { to: "/notifications", label: "Thông báo", protected: true },
];

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const isOperationsStaff = ["RECEPTIONIST", "HOUSEKEEPING", "MANAGER", "ADMIN"].includes(String(user?.role ?? "").toUpperCase());
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return undefined;
    }

    let active = true;
    let latestRequest = 0;
    setUnreadCount(0);

    const refreshNotifications = async (signal) => {
      const requestId = ++latestRequest;
      try {
        const result = await api.notifications.mine();
        if (active) {
          if (requestId === latestRequest) {
            setUnreadCount(
              result.data.filter((notification) => notification.read === false)
                .length,
            );
          }
          if (signal?.event_type === "BOOKING_CANCELLED") {
            const notification = result.data.find(
              (item) => item.id === signal.notification_id,
            );
            const cancelledBy = notification?.payload?.cancelledBy;
            if (
              typeof cancelledBy === "string" &&
              cancelledBy.toUpperCase() === "ADMIN"
            ) {
              showToast("Đặt phòng của bạn đã bị quản trị viên hủy.", "info");
            }
          }
        }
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
  }, [isAuthenticated, showToast, user?.id]);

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
    logout();
    closeMenus();
    navigate("/");
  };

  return (
    <header className="site-header">
      <div className="container header__inner">
        <Brand />
        <button
          className="icon-button header__menu-button"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>

        <nav
          id="primary-navigation"
          className={`header__nav${menuOpen ? " header__nav--open" : ""}`}
          aria-label="Điều hướng chính"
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
                <span>{item.label}</span>
                {item.to === "/notifications" && unreadCount > 0 && (
                  <span
                    className="notification-badge"
                    aria-label={`${unreadCount} thông báo chưa đọc`}
                  >
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}

          {isAuthenticated ? (
            <div className="account-menu">
              <button
                type="button"
                className="account-menu__trigger"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((open) => !open)}
              >
                <span className="account-menu__avatar">
                  {user.fullName?.charAt(0) ?? "C"}
                </span>
                <span className="account-menu__label">
                  {user.fullName?.split(" ").at(-1)}
                </span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              {accountOpen && (
                <div className="account-menu__popover">
                  <div className="account-menu__summary">
                    <strong>{user.fullName}</strong>
                    <span>{user.email}</span>
                  </div>
                  <NavLink to="/notifications" onClick={closeMenus}>
                    <Bell size={17} /> Thông báo
                  </NavLink>
                  <NavLink to="/reviews" onClick={closeMenus}>
                    <Star size={17} /> Đánh giá của tôi
                  </NavLink>
                  {api.membership && canReadMembership(user.role) && (
                    <NavLink to="/membership" onClick={closeMenus}>Thành viên</NavLink>
                  )}
                  {api.membership && canManageMembership(user.role) && (
                    <NavLink to="/membership/manage" onClick={closeMenus}>Quản lý thành viên</NavLink>
                  )}
                  {api.promotions && canManagePromotions(user.role) && (
                    <NavLink to="/promotions/manage" onClick={closeMenus}>Quản lý ưu đãi</NavLink>
                  )}
                  {api.invoices && canReadOwnInvoices(user.role) && (
                    <NavLink to="/invoices" onClick={closeMenus}>Chứng từ của tôi</NavLink>
                  )}
                  {api.invoices && canReadStaffInvoices(user.role) && (
                    <NavLink to="/invoices/staff" onClick={closeMenus}>Phát hành chứng từ</NavLink>
                  )}
                  {api.refunds && canManageOrders(user.role) && (
                    <NavLink to="/payments/refunds" onClick={closeMenus}>Hoàn tiền</NavLink>
                  )}
                  {api.revenue && canReadRevenue(user.role) && (
                    <NavLink to="/reports/revenue" onClick={closeMenus}>Thực thu MOCK</NavLink>
                  )}
                  {isOperationsStaff && <NavLink to="/operations" onClick={closeMenus}>
                    <ShieldCheck size={17} /> Cổng vận hành
                  </NavLink>}
                  {isAdmin && (
                    <NavLink to="/admin" onClick={closeMenus}>
                      <ShieldCheck size={17} /> Quản trị
                    </NavLink>
                  )}
                  <button type="button" onClick={handleLogout}>
                    <LogOut size={17} /> Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : (
            <NavLink
              className="button button--small button--navy"
              to="/login"
              onClick={closeMenus}
            >
              <UserRound size={16} /> Đăng nhập
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}
