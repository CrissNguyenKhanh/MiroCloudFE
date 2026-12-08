# CloudStay 2.0 — Platform & Administration Implementation Plan (Khánh)

## 1. Architecture & File Strategy
To keep boundaries clear for all 4 developers without breaking existing relative imports:
- `src/styles/tokens.css` + `src/styles/components.css` + `src/styles/index.css` — unified Premium Hospitality & SaaS Design System tokens, typography scale, spacing, radii, elevation, and responsive rules (preserving all existing Thạch/Hiền classes and Vietnamese Noto Serif fonts).
- `src/shared/ui/` — standardized accessible UI primitives (`Button`, `IconButton`, `Input`, `PasswordInput`, `Select`, `Checkbox`, `Switch`, `SearchInput`, `Textarea`, `Badge`, `StatusBadge`, `RoleBadge`, `Avatar`, `Card`, `Modal`, `ConfirmDialog`, `Drawer`, `Dropdown`, `Tooltip`, `Tabs`, `Pagination`, `DataTable`, `Breadcrumb`, `PageHeader`, `StatCard`, `EmptyState`, `ErrorState`, `LoadingState`, `Skeleton`, `FormField`, `SectionHeader`) + re-export/compatibility wrappers in `src/components/common/`.
- `src/shared/auth/rbac.js` — canonical 6 account roles + `GUEST`, `USER -> CUSTOMER` normalization, static `ROLE_PERMISSIONS` matching `identity-service/src/config/rbac.js`, role metadata, default role destinations, and `isSafeInternalPath()`.
- `src/shared/config/navigation.js` & `src/routes/moduleRegistry.jsx` — extensible route & role-aware sidebar/header navigation configuration so Thạch, Hiền, and Nam can register routes and menu items without rewriting layouts.
- `src/shared/layouts/` + `src/layouts/{MainLayout,AdminLayout,DashboardLayout}.jsx` — unified Customer Layout (with Public Settings context, Notification Dropdown, User Menu) and shared Role-Aware Dashboard Layout (collapsible desktop sidebar, mobile drawer, topbar, breadcrumbs, notification dropdown, user menu).
- `src/features/platform/` — Khánh's feature modules:
  - `account/` (`AccountLayout`, `ProfilePage`, `SecurityPage`)
  - `admin/` (`AdminDashboardPage`, `AdminUsersPage`, `AdminStaffPage`, `AdminRolesPage`, `AdminAuditLogsPage`, `AdminSettingsPage`)
  - `notifications/` (`NotificationDropdown`, `NotificationCenterView` shared by customer & admin)
  - `portal/` (`PortalUnavailablePage` / role workspace shell for `MANAGER`, `RECEPTIONIST`, `HOUSEKEEPING`, `SUPPORT`)
  - `dev/` (`DesignSystemShowcasePage` dev-only preview route, excluded from production navigation)

## 2. Execution Sequence (P0 -> P1)
1. **Design System & Shared UI Kit (`P0`)**: Create CSS tokens aligned with `#142C3C` Primary Navy, `#203C4B` Secondary Navy, `#C5A572` Champagne Gold, `#F7F4EE` Ivory, `#FFFFFF` White, semantic status colors, and implement the full shared UI component kit with keyboard/focus accessibility.
2. **API Client, Adapters & Mock Parity (`P0/P1`)**:
   - Upgrade `client.js` (`X-Request-Id`, caller `AbortSignal` support, `404`/`409`/`429`/`401` handling, `30000ms` default timeout).
   - Expand `http/identity.js` & `http/notifications.js` to cover all verified P0 & P1 endpoints.
   - Expand `mockAdapter.js` & `mockData.js` with all 6 roles, profile, password, staff, dashboard, audit logs, settings, and filtered notifications.
3. **AuthContext, RBAC & Route Guards (`P0`)**:
   - Implement `rbac.js`, `PublicSettingsContext`, `AuthContext` updates (`role`, `permissions`, `hasPermission`, `updateUser`, `SESSION_REVOKED`/`ACCOUNT_LOCKED` handling).
   - Implement `ProtectedRoute`, `GuestRoute`, `RoleRoute`, `PermissionRoute`, `AdminRoute` compatibility.
4. **Shared Layouts (`P0`)**:
   - Upgrade `Header`, `Footer`, `MainLayout` with `NotificationDropdown`, Profile link, Staff Portal shortcut, Public Settings hydration.
   - Build reusable `DashboardLayout` (desktop collapsible sidebar + topbar + breadcrumb + notification dropdown + user menu + mobile drawer) and adapt `AdminLayout` around it while keeping existing tests happy.
5. **Authentication & Personal Account (`P0`)**:
   - Redesign `LoginPage` & `RegisterPage` (Premium Hospitality split-screen, `PasswordInput`, password strength meter, locked/429 handling, 6-role redirect, safe return URL).
   - Build `AccountLayout`, `ProfilePage` (`GET/PATCH /users/me`), `SecurityPage` (`PATCH /users/me/password` + session invalidation flow).
6. **Super Admin Portal & Notifications (`P0/P1`)**:
   - Upgrade `AdminDashboardPage` (`GET /admin/dashboard` + SVG role breakdown & 30-day registration charts + recent users/audit logs + preserved room/booking snapshot).
   - Upgrade `AdminUsersPage` (search debounced + AbortSignal cancellation, role/status/sort filters, server pagination, User Detail drawer, Role change & Lock/Unlock `ConfirmDialog`, 409 last-admin/self protection handling).
   - Build `AdminStaffPage` (`POST/PATCH /admin/staff`, directory + create/edit modals).
   - Upgrade `NotificationsPage` & `AdminNotificationsPage` (All/Unread/Read tabs, type filter, pagination, `read-all`, `unread-count`, WS realtime).
   - Build `AdminRolesPage` (read-only 6-role + Guest permission matrix + audience clarification).
   - Build `AdminAuditLogsPage` (`GET /admin/audit-logs`, filters, detail drawer, Request ID copy).
   - Build `AdminSettingsPage` (`GET/PATCH /admin/settings`, grouped validation, dirty state, public sync).
   - Build Role Portal Shells (`/management`, `/operations/reception`, `/operations/housekeeping`, `/support`).
7. **Verification & Handoff**:
   - Responsive browser inspection (`360px`, `390px`, `768px`, `1024px`, `1440px`, `1920px`).
   - Full Vitest unit/component/contract test suite + `npm run build` + `git diff --check`.
   - Real API smoke test against local Docker/Node services if available.
   - Complete documentation in `docs/frontend/`, `docs/team/FRONTEND-FOUNDATION-HANDOFF.md`, and `docs/reports/KHANH-FRONTEND-REPORT.md`.
