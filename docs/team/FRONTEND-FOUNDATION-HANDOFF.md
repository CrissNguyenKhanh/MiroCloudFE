# CloudStay 2.0 — Frontend Foundation Handoff (Team Integration Guide)

> **From:** Khánh (Platform & Administration)  
> **To:** Thạch (Customer & Booking), Hiền (Commerce & Membership), Nam (Hotel Operations)

---

## 1. Compatibility Guarantees for Existing Modules

1. **All Phase 1 Customer & Booking Pages Preserved:**
   - `HomePage`, `SearchPage`, `RoomDetailPage`, `CheckoutPage`, `BookingResultPage`, `MyBookingsPage`, `MyReviewsPage`, `AdminRoomsPage`, `AdminBookingsPage`, `AdminReviewsPage`, and `AdminOutboxPage` retain their existing UX and API adapters.
   - `user.role` stays lowercase (`'customer' | 'receptionist' | 'housekeeping' | 'support' | 'manager' | 'admin'`, with `'user'` normalized to `'customer'`).
   - Legacy CSS custom properties (`--navy-*`, `--cream-*`, `--copper-*`) remain aliased to `--cs-*` in `src/styles/tokens.css`.
2. **Real API / Mock API Toggle Safe:**
   - `vitest` always isolates tests in Mock Mode (`vite.config.js`).
   - Production builds without `VITE_USE_MOCK_API=false` continue defaulting to Mock Mode safely.

---

## 2. How Each Team Plugs In Without Editing Shared Core Files

### Thạch — Customer & Booking
- Use components from `src/shared/ui` (`Button`, `Modal`, `ConfirmDialog`, `Pagination`, `Skeleton`, `DataTable`, `StatusBadge`) for new booking/wishlist/media widgets.
- Public hotel settings (`hotelName`, `contactHotline`, `defaultCheckInTime`, `defaultCheckOutTime`, `publicPolicies`) are available anywhere via `usePublicSettings()` (`src/contexts/PublicSettingsContext.jsx`).
- To register additional Customer-facing or Admin Booking nav links, add entries to `DASHBOARD_NAV_GROUPS` in `src/shared/config/navigation.js`.

### Hiền — Commerce & Membership (`/management` & Customer Checkout/Membership)
- Replace the placeholder `<PortalWorkspacePage ... />` for `/management` inside `src/routes/moduleRegistry.jsx` (`STAFF_PORTAL_ROUTES`) with your Manager & Commerce portal pages (`<Outlet />` / nested routes).
- Register new Management sidebar links inside `DASHBOARD_NAV_GROUPS` (`src/shared/config/navigation.js`) with `roles: [ROLES.MANAGER, ROLES.ADMIN]` and appropriate `PERMISSIONS` (`PROMOTIONS_MANAGE`, `MEMBERSHIP_MANAGE`, `PAYMENTS_READ`, `REPORTS_READ`).
- Use `DataTable`, `StatCard`, `Modal`, `FormField`, and `Badge` from `src/shared/ui` for Invoices, Vouchers, Loyalty Points, and Revenue charts.

### Nam — Hotel Operations (`/operations/reception`, `/operations/housekeeping`, `/management`)
- Replace the placeholder `PortalWorkspacePage` entries for `/operations/reception` and `/operations/housekeeping` in `src/routes/moduleRegistry.jsx` with your Receptionist Desk and Housekeeping/Maintenance pages.
- Guard specific actions or tabs with `hasPermission(PERMISSIONS.OPERATIONS_CHECKIN)`, `PERMISSIONS.OPERATIONS_CHECKOUT`, `PERMISSIONS.HOUSEKEEPING_UPDATE`, `PERMISSIONS.MAINTENANCE_CREATE`, or `<PermissionRoute>`.
- Both portals automatically inherit `DashboardLayout` (sidebar collapse, mobile drawer, topbar breadcrumbs, `RoleBadge`, `NotificationDropdown`, account dropdown, clean logout).

---

## 3. Known Cross-Service Backend Caveat

- Verified by reading `D:\aecloud\cloud-room-booking\services\booking-service\src\routes\index.js`:
  - `booking-service` `/api/v1/admin/*` endpoints currently guard routes with `requireRole("ADMIN")` only (Backend was not edited in Phase 2).
  - If Manager or Receptionist roles later call booking management endpoints on Booking Service in Real API Mode, Booking Service routes should be updated by the backend/domain owner to include `MANAGER` / `RECEPTIONIST` as defined in `ROLE-PERMISSION-MATRIX.md`.
