# CloudStay 2.0 — Frontend Platform & Administration Audit

- **Auditor**: Senior Frontend Engineer / UI/UX Designer / Fullstack Integration Engineer (for Khánh — Platform & Administration)
- **Date**: 2026-12-05
- **Repository**: `D:\aecloud\MiroCloudFE`
- **Branch / HEAD**: `fix/full-ui-typography-responsive` @ `62e65a2` (`fix(ui): repair Vietnamese typography and responsive layouts`)
- **Pre-existing Uncommitted Files**: `ui-dialog-hook-review.txt`, `ui-full-review.patch`, `ui-review.patch` (untracked; left untouched). Local env: `.env.development.local` (`VITE_USE_MOCK_API=false`, `http://localhost:3001..3003`, `10000ms`), `.env.local` (empty).

---

## 1. Current Stack & Baseline Verification

- **Dependencies**: `react@19.1.1`, `react-dom@19.1.1`, `react-router-dom@7.9.1`, `lucide-react@0.544.0`, `vite@7.1.7`, `vitest@5.0.3`, `@testing-library/react@16.3.0`, `jsdom@27.0.0`. Plain JS/JSX + CSS + Context API (no TypeScript, no CSS framework).
- **Baseline Test Run (`npm run test:run`)**:
  - **26/27 test files PASS, 123/124 tests PASS** under parallel worker contention.
  - **1 intermittent timeout**: `src/pages/admin/AdminBookingsPage.test.jsx` timed out at `5164ms` (> `5000ms` default) while creating 27 jsdom instances concurrently; passed cleanly in `1616ms` (`7.02s` total) when executed standalone.
- **Baseline Build (`npm run build`)**: **PASS** (`23.19s`, outputs `dist/index.html`, JS `468.55 kB`, CSS `63.72 kB`, local Vietnamese `Noto Serif` woff2 assets).
- **Local Backend Health Check**: Ports `3001`, `3002`, `3003` were offline during Phase A audit.

---

## 2. Detailed Audit by Area

### 2.1 Architecture & Team Boundaries
- `src/App.jsx` registers all customer and admin routes inline without modular route/navigation registries.
- Shared components live flat in `src/components/common/` alongside feature components (`rooms/`, `reviews/`, `media/`, `payments/`, `bookings/`).
- Thạch (`HomePage`, `SearchPage`, `RoomDetailPage`, `CheckoutPage`, `BookingResultPage`, `MyBookingsPage`, `MyReviewsPage`, `AdminRoomsPage`, `AdminBookingsPage`, `AdminReviewsPage`, `AdminOutboxPage`, `AdminMediaManager`) and Hiền (`PaymentPanel`, `PaymentStatusBadge`) already have active code and tests that must remain conflict-free and unbroken.

### 2.2 Design System & Vietnamese Typography
- Commit `62e65a2` bundled local `Noto Serif` Latin + Vietnamese woff2 font files (`src/assets/fonts/`) and added `useDialogAccessibility.js` (focus trap, Escape handling, body scroll lock).
- `src/styles/index.css` is 4,638 lines with partial `:root` tokens (`--navy-950..700`, `--cream-50..300`, `--copper-500/600`) alongside many hardcoded hex colors (`#f1f3f2`, `#dfe3e0`, `#18313b`, `#8a672b`, etc.).
- Missing reusable UI primitives: `Button`, `IconButton`, `Input`, `PasswordInput`, `Select`, `Checkbox`, `Switch`, `SearchInput`, `Textarea`, `Badge`, `StatusBadge` (generic), `RoleBadge`, `Avatar`, `Card`, `Modal`, `ConfirmDialog`, `Drawer`, `Dropdown`, `Tooltip`, `Tabs`, `Pagination`, `DataTable`, `Breadcrumb`, `PageHeader`, `StatCard`, `Skeleton`, `FormField`, `SectionHeader`.

### 2.3 Baseline Browser Visual Audit (`http://127.0.0.1:4173/`, Mock Mode)
Inspected desktop (`1440×900`) and mobile (`390×844`):
1. **Home (`/`)**: Zero horizontal overflow. Vietnamese diacritics render cleanly. Hero date inputs show native browser `MM/DD/YYYY` formatting; `Số khách` select shows an uneven gap before the caret. (Owned by Thạch — leave Home layout intact, polish shared input styles carefully without breaking existing classes).
2. **Auth (`/login`, `/register`)**: Split-screen layout aligns cleanly on desktop and stacks on mobile with zero horizontal overflow. Gaps: password fields lack show/hide toggle; Register lacks password-strength feedback; Login lacks locked-account/rate-limit visual callouts and redirects only `admin` -> `/admin` instead of all 6 roles.
3. **Admin Portal (`/admin`, `/admin/users`)**:
   - **Critical Mobile Bug (`390×844`)**: `.admin-sidebar` turns into a horizontal bottom bar with 7 items that overflows past the right viewport edge (`Tài khoản` clipped, `Outbox` off-screen) while `.admin-sidebar__bottom` is `display: none`, leaving mobile users with **no way to see their account, return to the storefront, or sign out**.
   - **No Admin Topbar / Utility Header**: Missing breadcrumbs, collapsible sidebar toggle, mobile drawer, notification dropdown bell, and user dropdown menu.
   - **Admin Users (`/admin/users`)**: Uses native `window.confirm()`, has no search/filter/sort/pagination, no User Detail drawer, no Role Update (`PATCH /api/v1/admin/users/:id/role`), raw English strings (`Customer`, `Admin`, `ACTIVE`), blank creation dates in mock data, and visually unclear disabled state on the self-lock button.
   - **Table Overflow on Mobile**: `760px` min-width tables push action buttons off-screen inside scrollable wrappers; needs responsive summary metadata / card-or-drawer access alongside accessible table scrolling.

### 2.4 API Client, Real API Integration & Mock Mode
- `src/api/config.js`: Default `timeoutMs` is `10_000` instead of `30_000` when `VITE_API_TIMEOUT_MS` is unset.
- `src/api/client.js`:
  - Does not generate/send `X-Request-Id` header.
  - Does not merge caller `options.signal` (`AbortController`) with timeout abort controller (needed for cancelling stale debounced search requests).
  - Fallback `humanMessage` for `409` assumes `"Phòng vừa được khách khác đặt..."` even on Identity endpoints; lacks explicit fallback strings for `404` and `429`.
- `src/api/http/identity.js` only implements `me`, `login`, `register`, `adminListUsers` (without query params!), and `updateUserStatus`. Missing 11 new Backend endpoints (`PATCH /users/me`, `PATCH /users/me/password`, `GET /admin/users` filters/meta, `GET /admin/users/:id`, `PATCH /admin/users/:id/role`, `POST /admin/staff`, `PATCH /admin/staff/:id`, `GET /admin/dashboard`, `GET /admin/audit-logs`, `GET /settings/public`, `GET/PATCH /admin/settings`).
- `src/api/http/notifications.js` does not pass `status`/`type`/`page`/`limit` query filters to `GET /api/v1/notifications`, does not call `GET /api/v1/notifications/unread-count`, and still loops individual `PATCH /notifications/:id/read` calls instead of using `PATCH /api/v1/notifications/read-all`.
- `src/api/mock/mockAdapter.js` only seeds `customer` and `admin` accounts and lacks mocks for Profile update, Password change, Staff CRUD, Role update, Dashboard stats, Audit logs, Public/Admin settings, and filtered/paginated Notifications.

### 2.5 Authentication, RBAC & Route Guards
- `normalizeUser` lowercases roles (`customer`, `admin`) but does not normalize legacy `USER` -> `CUSTOMER` or reject invalid roles.
- `AuthContext` only exposes `isAdmin` (`role === 'admin'`), missing `role`, `permissions`, `hasPermission`, `hasRole`, `updateUser` (for profile edits), and explicit `SESSION_REVOKED` / `ACCOUNT_LOCKED` messaging.
- `ProtectedRoute.jsx` only provides `ProtectedRoute` and `AdminRoute`. Missing `GuestRoute`, `RoleRoute`, `PermissionRoute`, safe internal return URL validation, and non-admin staff routes (`/management`, `/operations/reception`, `/operations/housekeeping`, `/support`).

### 2.6 Missing Platform & Administration Screens
- My Account & Profile (`/account`, `/account/security`)
- Staff Management (`/admin/staff`)
- Roles & Permissions Matrix (`/admin/roles`)
- Audit Logs (`/admin/audit-logs`)
- System Settings (`/admin/settings`)
- Staff Module Landing Shells (`/management`, `/operations/reception`, `/operations/housekeeping`, `/support`)
- Upgraded Super Admin Dashboard (`GET /api/v1/admin/dashboard` alongside existing room/booking snapshot)
- Upgraded Notification Dropdown & Notification Center (filters, pagination, `unread-count`, `read-all`)

### 2.7 High-Conflict Areas to Protect
- `HomePage.jsx`, `SearchPage.jsx`, `RoomDetailPage.jsx`, `CheckoutPage.jsx`, `BookingResultPage.jsx`, `MyBookingsPage.jsx`, `MyReviewsPage.jsx`, `AdminRoomsPage.jsx`, `AdminBookingsPage.jsx`, `AdminReviewsPage.jsx`, `AdminOutboxPage.jsx`, `AdminMediaManager.jsx`, `PaymentPanel.jsx` and all `src/api/http/{bookings,rooms,media,payments,reviews}.js`.
- Shared files (`src/App.jsx`, `src/styles/index.css`, `src/layouts/*`, `src/components/common/*`, `src/api/client.js`, `src/api/http/mapping.js`) must remain backward compatible with all existing CSS classes, exports, and component test mocks.
