import { NavLink, Outlet } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../../contexts/AuthContext";
import { getDefaultRouteForRole, PERMISSIONS } from "../../../shared/auth/rbac";
import { ACCOUNT_NAV_ITEMS } from "../../../shared/config/navigation";
import { Avatar, RoleBadge } from "../../../shared/ui";

export default function AccountLayout() {
  const { t } = useTranslation(["account", "common"]);
  const { user, role, hasPermission, isAdmin, isStaff } = useAuth();

  const visibleItems = ACCOUNT_NAV_ITEMS.filter((item) => {
    if (item.customerOnly && !hasPermission(PERMISSIONS.BOOKINGS_READ_OWN)) {
      return false;
    }
    if (item.permission && !hasPermission(item.permission)) {
      return false;
    }
    return true;
  });

  return (
    <div className="page page--soft account-page">
      <section className="account-page__hero">
        <div className="container account-page__hero-row">
          <div>
            <span className="eyebrow">{t("account:layout.title")}</span>
            <h1>{t("account:layout.title")}</h1>
            <p>{t("account:layout.subtitle")}</p>
          </div>
          <RoleBadge role={role} showApiCode />
        </div>
      </section>

      <section className="section account-page__content">
        <div className="container account-shell">
          <aside className="account-nav" aria-label={t("account:layout.navAria")}>
            <div className="account-nav__profile">
              <Avatar
                src={user?.avatarUrl}
                name={user?.fullName}
                email={user?.email}
                size="md"
              />
              <div>
                <strong>{user?.fullName || t("common:app.brand")}</strong>
                <span>{user?.email}</span>
              </div>
            </div>

            {visibleItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `account-nav__link${isActive ? " account-nav__link--active" : ""}`
                  }
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{t(`common:navRoutes.${item.to}`, { defaultValue: item.label })}</span>
                </NavLink>
              );
            })}

            {(isAdmin || isStaff) && (
              <NavLink
                to={getDefaultRouteForRole(role)}
                className="account-nav__link"
                style={{ marginTop: 8, borderTop: "1px solid var(--cs-border-subtle)", paddingTop: 14 }}
              >
                <ChevronRight size={17} aria-hidden="true" />
                <span>{isAdmin ? t("common:portals.admin") : t("common:portals.workPortal")}</span>
              </NavLink>
            )}
          </aside>

          <div className="platform-stack">
            <Outlet />
          </div>
        </div>
      </section>
    </div>
  );
}
