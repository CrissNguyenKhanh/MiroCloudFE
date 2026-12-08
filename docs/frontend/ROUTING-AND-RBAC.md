# CloudStay 2.0 — Routing, RBAC & Route Guards

> **Authoritative Source:** `src/shared/auth/rbac.js`, `src/contexts/AuthContext.jsx`, `src/routes/ProtectedRoute.jsx`, `src/routes/moduleRegistry.jsx`, `src/shared/config/navigation.js`, `src/App.jsx`

---

## 1. Canonical Roles & Compatibility Mapping

| Canonical Key (`user.role`) | Backend `apiValue` | Display Label | Default Landing Route |
|---|---|---|---|
| `guest` | `GUEST` | Khách vãng lai | `/` |
| `customer` (also normalizes legacy `USER`) | `CUSTOMER` | Khách hàng | `/` |
| `receptionist` | `RECEPTIONIST` | Lễ tân | `/operations/reception` |
| `housekeeping` | `HOUSEKEEPING` | Buồng phòng | `/operations/housekeeping` |
| `support` | `SUPPORT` | Hỗ trợ | `/support` |
| `manager` | `MANAGER` | Quản lý khách sạn | `/management` |
| `admin` | `ADMIN` | Quản trị hệ thống | `/admin` |

### Key Helpers (`src/shared/auth/rbac.js`)
- `normalizeRole(role)`: Maps `'USER'`/`'user'` -> `'customer'`; validates against `ACCOUNT_ROLES` and returns `null` for invalid or `'GUEST'` strings (**default-deny**).
- `toApiRole(role)`: Converts frontend lowercase role to uppercase backend API role string.
- `isStaffRole(role)`: True for `receptionist | housekeeping | support | manager`.
- `isAdminRole(role)`: True strictly for `admin`.
- `hasRole(allowed)` / `hasPermission(permission)` (both on `useAuth()` and standalone in `rbac.js`).
- `isSafeInternalReturnUrl(path)` / `canRoleAccessPath(role, path)` / `resolvePostLoginDestination(role, intended)`: Blocks protocol-relative `//`, external URLs, control chars, `/login`, `/register`, `/forbidden` in return URLs.

> **Important Security Note:** UI route guards improve UX only. All actual authorization checks are enforced on the backend microservices (Identity `3001`, Booking `3002`, Notification `3003`). Do **not** grant `ADMIN` privileges to `MANAGER` or Staff in frontend routes.

---

## 2. Permission Matrix (`PERMISSIONS` in `src/shared/auth/rbac.js`)

39 permission keys synchronized with `identity-service/src/config/rbac.js`, covering:
- **Account & Identity:** `profile.read`, `profile.update`, `users.read`, `users.manage`, `staff.create`, `staff.manage`, `roles.manage`, `audit.read`, `dashboard.read`, `settings.read_public`, `settings.manage`.
- **Booking & Commerce:** `rooms.read`, `rooms.manage`, `bookings.create`, `bookings.read_own`, `bookings.read`, `bookings.manage`, `payments.create`, `payments.read`, `payments.manage`, `promotions.manage`, `membership.read_own`, `membership.manage`, `services.order_own`, `services.manage`, `reviews.manage`, `reports.read`.
- **Operations & Support:** `operations.read`, `operations.checkin`, `operations.checkout`, `housekeeping.read`, `housekeeping.update`, `housekeeping.assign`, `maintenance.read`, `maintenance.create`, `maintenance.manage`, `support.manage`.
- **Notifications:** `notifications.read`, `notifications.manage`.

View the interactive read-only matrix inside the app at `/admin/roles`.

---

## 3. Route Guards (`src/routes/ProtectedRoute.jsx`)

| Component | Purpose | Behavior |
|---|---|---|
| `<ProtectedRoute>` | Requires any authenticated account | Shows `LoadingState` while `isInitializing` (`/users/me`), `ErrorState` + retry if session verify fails on network/5xx, redirects anonymous users to `/login` (`state.from`) or `/` immediately after explicit logout (`justLoggedOut`). |
| `<GuestRoute>` | Wraps `/login` & `/register` | Redirects signed-in users via `resolvePostLoginDestination(role, location.state?.from)`. |
| `<RoleRoute allowedRoles={[...]}>` | Restricts route to specific roles | Redirects unauthorized signed-in roles to `/forbidden` (403 `ForbiddenPage`). |
| `<PermissionRoute permission="..." permissions={[...]} requireAll={false}>` | Permission-based guard | Checks `hasPermission` (OR by default, AND with `requireAll`), else navigates to `/forbidden`. |
| `<AdminRoute>` | Super Admin guard | Convenience wrapper for `<RoleRoute allowedRoles={[ROLES.ADMIN]}>`. |

---

## 4. Application Route Map (`src/App.jsx`)

- **Public / Guest (`MainLayout`):**
  - `/` (`HomePage`), `/rooms` (`SearchPage`), `/rooms/:roomId` (`RoomDetailPage`), `/design-system` (`DesignSystemShowcasePage` dev/reference), `/forbidden` (`ForbiddenPage`), `*` (`NotFoundPage`).
  - `/login` (`LoginPage`), `/register` (`RegisterPage`) wrapped in `<GuestRoute>`.
- **Authenticated Customer / Any Logged-In User (`MainLayout` + `<ProtectedRoute>`):**
  - `/checkout/:roomId`, `/bookings/:bookingId/result`, `/bookings`, `/reviews`, `/notifications` (`NotificationsPage`).
  - `/account` (`AccountLayout` -> index `ProfilePage`, `security` -> `SecurityPage`).
- **Staff Operational Portals (`DashboardLayout` + `<RoleRoute>` via `src/routes/moduleRegistry.jsx`):**
  - `/management` (`[ROLES.MANAGER, ROLES.ADMIN]`)
  - `/operations/reception` (`[ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN]`)
  - `/operations/housekeeping` (`[ROLES.HOUSEKEEPING, ROLES.MANAGER, ROLES.ADMIN]`)
  - `/support` (`[ROLES.SUPPORT, ROLES.MANAGER, ROLES.ADMIN]`)
- **Super Admin Platform & Operations (`AdminLayout` + `<AdminRoute>`):**
  - `/admin` (`AdminDashboardPage`), `/admin/users` (`AdminUsersPage`), `/admin/staff` (`AdminStaffPage`), `/admin/roles` (`AdminRolesPage`), `/admin/notifications` (`AdminNotificationsPage`), `/admin/audit-logs` (`AdminAuditLogsPage`), `/admin/settings` (`AdminSettingsPage`).
  - Preserved Booking/Media Admin Modules: `/admin/rooms`, `/admin/bookings`, `/admin/reviews`, `/admin/outbox`.

---

## 5. Auth Context & Session Lifecycle (`src/contexts/AuthContext.jsx`)

- **Restoration:** On mount in Real API Mode, if an unexpired JWT exists (`getStoredAccessToken()`), `isInitializing = true` until `GET /api/v1/users/me` finishes. Non-401/403 network/5xx failures display retryable `SessionRestoreError` instead of logging the user out prematurely.
- **Invalid/Locked Role Safety:** `normalizeSessionUser` rejects accounts with `status === 'locked'` or unrecognized roles (**default-deny**).
- **Explicit Logout vs Session Revocation:**
  - `logout()` sets `justLoggedOut` so `<ProtectedRoute>` sends the browser cleanly to `/` instead of trapping the next user with the previous user's `state.from`.
  - `invalidateSession(reason)` / `cloudstay:unauthorized` attaches human-readable Vietnamese `sessionNotice` (`PASSWORD_CHANGED`, `SESSION_REVOKED`, `ACCOUNT_LOCKED`) displayed inside `LoginPage`.
- **Safe Mock Testing Hook:** Components shared with unit tests that mount without `<AuthProvider>` use `useOptionalAuth()` instead of crashing.
