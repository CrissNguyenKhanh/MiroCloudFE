# KHÁNH FRONTEND REPORT — CLOUDSTAY 2.0 PHASE 2: FRONTEND FOUNDATION & PLATFORM ADMINISTRATION

**Repository Frontend:** `D:\aecloud\MiroCloudFE` (branch `fix/full-ui-typography-responsive` @ `62e65a2`, working tree giữ toàn bộ thay đổi local chưa commit)  
**Backend Reference (Read-Only):** `D:\aecloud\cloud-room-booking` (`identity-service` `:3001`, `booking-service` `:3002`, `notification-service` `:3003`)  
**Người thực hiện:** Antigravity (theo vai trò Senior Frontend / UI-UX / Fullstack Integration / QA Engineer)  
**Chủ sở hữu phân hệ:** Khánh (Platform & Administration)

---

## A. Tóm tắt thực thi (Executive Summary)

Nhiệm vụ **Phase 2: Frontend Foundation & Platform Administration** cho CloudStay 2.0 đã được triển khai hoàn chỉnh trong working tree local của `MiroCloudFE`, kiểm thử tự động, kiểm thử giao diện đa kích thước trong trình duyệt và smoke test API thật trên cụm Docker local (PostgreSQL 17 + 3 microservice):

1. **Audit & Kế hoạch trước triển khai:** Đọc toàn bộ codebase Frontend và đối chiếu trực tiếp source code + contracts của Backend (`identity-service`, `booking-service`, `notification-service`), xuất báo cáo kiểm toán tại `docs/audit/FRONTEND-PLATFORM-AUDIT.md` và kế hoạch triển khai tại `docs/plans/KHANH-FRONTEND-IMPLEMENTATION.md`.
2. **Design System & Shared UI Kit:** Xây dựng hệ thống token CSS thống nhất (`src/styles/tokens.css`, `src/styles/ui.css`, `src/styles/platform.css`) với bảng màu Premium Hospitality (`#142C3C` navy, `#203C4B`, `#C5A572` champagne gold, `#F7F4EE` ivory), giữ nguyên typography `Noto Serif` tiếng Việt, đồng thời bảo toàn alias tương thích ngược (`--navy-*`, `--cream-*`, `--copper-*`) cho các module của Thạch và Hiền. Xây dựng trọn bộ shared UI components tại `src/shared/ui/`.
3. **RBAC 6 vai trò, Route Guards & Portal Shells:** Chuẩn hóa 6 vai trò tài khoản (`customer`, `receptionist`, `housekeeping`, `support`, `manager`, `admin`) + `guest` cùng chuẩn hóa ngược `'USER' -> 'customer'` và ma trận 39 quyền trong `src/shared/auth/rbac.js` (default-deny cho role/status không hợp lệ). Bổ sung `GuestRoute`, `ProtectedRoute`, `RoleRoute`, `PermissionRoute`, `AdminRoute`, nâng cấp `DashboardLayout` (sidebar thu gọn/mở rộng, mobile drawer, topbar, breadcrumbs, notification dropdown, user menu) và đăng ký 4 portal vận hành (`/management`, `/operations/reception`, `/operations/housekeeping`, `/support`) qua `src/routes/moduleRegistry.jsx`.
4. **Auth, Account Center & Admin Platform Pages:** Thiết kế lại `LoginPage`, `RegisterPage`, `NotificationsPage`, `AdminNotificationsPage`, `AdminDashboardPage`, `AdminUsersPage`, `ForbiddenPage`, `NotFoundPage`; xây dựng mới `ProfilePage` (`/account`), `SecurityPage` (`/account/security`), `AdminStaffPage` (`/admin/staff`), `AdminRolesPage` (`/admin/roles`), `AdminAuditLogsPage` (`/admin/audit-logs`), `AdminSettingsPage` (`/admin/settings`), `NotificationDropdown` và `PublicSettingsContext`.
5. **Tích hợp API thật & Mock Mode Parity:** Nâng cấp `src/api/client.js` (timeout `30000ms`, `X-Request-Id`, `AbortSignal`, phân biệt `401 INVALID_CREDENTIALS`/`INVALID_CURRENT_PASSWORD` với `401 SESSION_REVOKED`/`403 ACCOUNT_LOCKED`, map lỗi `404`/`409`/`429`), hoàn thiện `src/api/http/identity.js` & `src/api/http/notifications.js`, cùng đồng bộ đầy đủ mock CRUD/filter/pagination/audit/settings trong `src/api/mock/mockAdapter.js` và di trú tự động `localStorage` cũ trong `src/api/mock/store.js`.

---

## B. Kiến trúc Frontend & Quy ước dùng chung đã thiết lập

- **Styling Layers (`src/styles/index.css`):**
  1. `src/styles/tokens.css` (palette, typography scale, spacing, radii, shadows, z-index, duration, legacy aliases)
  2. `src/styles/ui.css` (style hệ thống cho toàn bộ `src/shared/ui`)
  3. `src/styles/platform.css` (Auth Split Screen, Dashboard Shell, Account Center, Notification Popover, Filter Bar, Charts, RBAC Matrix, Mobile Responsive)
  4. `src/styles/index.css` (`@font-face` tiếng Việt, Public Header/Footer, các trang Booking/Rooms/Reviews/Checkout hiện hữu)
- **Layout Architecture:**
  - `MainLayout` (`Header` + `NotificationDropdown` + `Footer` đọc `usePublicSettings()`): dùng cho trang công khai, đặt phòng và Account Center.
  - `DashboardLayout` (`src/shared/layouts/DashboardLayout.jsx`): shell dùng chung cho `AdminLayout` và mọi Staff Portal thông qua `DASHBOARD_NAV_GROUPS` (`src/shared/config/navigation.js`).
- **Session & Security Lifecycle:**
  - `AuthContext` dùng `useOptionalAuth` fallback cho shared component khi test mount độc lập; giữ `isInitializing` cho tới khi `GET /api/v1/users/me` xác minh token xong; cho phép thử lại khi lỗi mạng/5xx thay vì xóa phiên oan; xóa phiên và hiển thị banner giải thích khi gặp `SESSION_REVOKED`, `PASSWORD_CHANGED`, `ACCOUNT_LOCKED`; reset `justLoggedOut` qua `LogoutHomeRedirect` để đăng xuất không làm rò rỉ route hạn chế sang tài khoản kế tiếp.

---

## C. Danh sách File đã tạo mới & Chỉnh sửa

### C.1. Styles & Design System
- **Tạo mới:** `src/styles/tokens.css`, `src/styles/ui.css`, `src/styles/platform.css`
- **Chỉnh sửa:** `src/styles/index.css` (import tokens/ui/platform, chuyển `.toast-viewport` xuống góc dưới phải để không che popover thông báo)

### C.2. Shared UI Components & Layouts
- **Tạo mới (`src/shared/ui/`):** `cn.js`, `Button.jsx`, `FormField.jsx`, `Inputs.jsx`, `SelectionControls.jsx`, `Badges.jsx`, `Avatar.jsx`, `Card.jsx`, `Typography.jsx`, `StatCard.jsx`, `Tabs.jsx`, `Pagination.jsx`, `DataTable.jsx`, `Overlays.jsx`, `Dropdown.jsx`, `Skeleton.jsx`, `States.jsx`, `index.js`
- **Tạo mới (Layout & Config):** `src/shared/layouts/DashboardLayout.jsx`, `src/shared/config/navigation.js`, `src/routes/moduleRegistry.jsx`
- **Chỉnh sửa:** `src/components/common/StatusBadge.jsx`, `src/components/common/Header.jsx`, `src/components/common/Footer.jsx`, `src/layouts/MainLayout.jsx`, `src/layouts/AdminLayout.jsx`

### C.3. Auth, RBAC, Contexts, Route Guards & API Adapters
- **Tạo mới:** `src/shared/auth/rbac.js`, `src/contexts/PublicSettingsContext.jsx`
- **Chỉnh sửa:** `src/main.jsx`, `src/App.jsx`, `src/contexts/AuthContext.jsx`, `src/routes/ProtectedRoute.jsx`, `src/api/config.js`, `src/api/client.js`, `src/api/http/mapping.js`, `src/api/http/identity.js`, `src/api/http/notifications.js`, `src/data/mockData.js`, `src/api/mock/store.js`, `src/api/mock/mockAdapter.js`

### C.4. Platform Pages & Feature Views
- **Tạo mới (`src/features/platform/`):**
  - `account/AccountLayout.jsx`, `account/ProfilePage.jsx`, `account/SecurityPage.jsx`
  - `notifications/NotificationDropdown.jsx`, `notifications/NotificationCenterView.jsx`
  - `portal/PortalWorkspacePage.jsx`
  - `dev/DesignSystemShowcasePage.jsx`
- **Tạo mới (`src/pages/admin/`):** `AdminStaffPage.jsx`, `AdminRolesPage.jsx`, `AdminAuditLogsPage.jsx`, `AdminSettingsPage.jsx`
- **Chỉnh sửa:** `src/pages/LoginPage.jsx`, `src/pages/RegisterPage.jsx`, `src/pages/NotificationsPage.jsx`, `src/pages/ForbiddenPage.jsx`, `src/pages/NotFoundPage.jsx`, `src/pages/admin/AdminDashboardPage.jsx`, `src/pages/admin/AdminUsersPage.jsx`, `src/pages/admin/AdminNotificationsPage.jsx`

### C.5. Tests & Tài liệu
- **Tạo mới (Tests):** `src/shared/auth/rbac.test.js`, `src/features/platform/auth/AuthFlow.test.jsx`, `src/features/platform/account/AccountPages.test.jsx`, `src/features/platform/admin/AdminPlatform.test.jsx`
- **Chỉnh sửa (Tests):** `src/api/http/contracts.test.js`, `src/components/common/Header.test.jsx`, `src/layouts/AdminLayout.test.jsx`
- **Tạo mới (Docs):**
  - `docs/audit/FRONTEND-PLATFORM-AUDIT.md`
  - `docs/plans/KHANH-FRONTEND-IMPLEMENTATION.md`
  - `docs/frontend/DESIGN-SYSTEM.md`
  - `docs/frontend/SHARED-COMPONENTS.md`
  - `docs/frontend/ROUTING-AND-RBAC.md`
  - `docs/frontend/PLATFORM-API-INTEGRATION.md`
  - `docs/team/FRONTEND-FOUNDATION-HANDOFF.md`
  - `docs/reports/KHANH-FRONTEND-REPORT.md`

> **Lưu ý an toàn:** Không chỉnh sửa hoặc xóa 3 file untracked có sẵn của người dùng (`ui-dialog-hook-review.txt`, `ui-full-review.patch`, `ui-review.patch`), không chỉnh sửa file `.env.development.local` hay `.env.local`, và không chỉnh sửa bất kỳ mã nguồn Backend nào.

---

## D. Chức năng đã hoàn thành (Domain Platform & Administration)

- **Authentication (`/login`, `/register`):** Split layout sang trọng; demo credentials của đủ 6 vai trò chỉ xuất hiện trong Mock Mode (`isMockMode === true`); `PasswordInput` bật/tắt ẩn hiện mật khẩu; thanh đo độ mạnh mật khẩu ở `/register`; ẩn field Phone khi chạy Real API Mode theo strict backend register contract; redirect email sau đăng ký về `/login` và hiển thị `sessionNotice` khi phiên bị thu hồi hoặc mật khẩu vừa đổi.
- **Personal Account Center (`/account`, `/account/security`):** Xem và cập nhật `fullName`, `phone`, `avatarUrl` (có xem trước Avatar realtime + xóa avatar gửi `avatar_url: null`), `preferredLanguage` (`vi`/`en`), giữ email/vai trò ở chế độ chỉ đọc. Trang Bảo mật hỗ trợ đổi mật khẩu `PATCH /users/me/password`, giữ nguyên phiên khi sai mật khẩu hiện tại (`401 INVALID_CURRENT_PASSWORD`) và yêu cầu đăng nhập lại sau khi đổi mật khẩu thành công.
- **Super Admin Dashboard (`/admin`):** 4 thẻ KPI nhân sự & tài khoản từ `GET /api/v1/admin/dashboard?days=7|30|90`, biểu đồ phân bố 6 vai trò RBAC, biểu đồ cột/đường đăng ký theo ngày, danh sách thành viên mới nhất, nhật ký kiểm toán gần đây, trạng thái `notifications.available` / `unreadCount`, kết hợp `Booking Service Snapshot` (bảo toàn ranh giới module).
- **User Management (`/admin/users`):** Tìm kiếm, lọc vai trò (6 roles), lọc trạng thái (`ACTIVE`/`LOCKED`), sắp xếp, phân trang; Drawer xem hồ sơ chi tiết (`GET /admin/users/:id`); đổi vai trò qua `ConfirmDialog`; khóa/mở khóa tài khoản qua `ConfirmDialog`, vô hiệu hóa nút tự khóa tài khoản đang đăng nhập và hiển thị thông báo lỗi nghiệp vụ `409` (`LAST_ADMIN_PROTECTED`, `SELF_LOCK_FORBIDDEN`, `SELF_ROLE_CHANGE_FORBIDDEN`).
- **Staff Management (`/admin/staff`):** Danh sách nhân sự với 2 chế độ xem (Bảng / Thẻ), Modal tạo nhân viên chỉ cho phép 4 `STAFF_ROLES` (`RECEPTIONIST`, `HOUSEKEEPING`, `SUPPORT`, `MANAGER` — tuyệt đối không lộ `ADMIN`), Modal chỉnh sửa thông tin + đổi bộ phận/trạng thái với xác nhận cảnh báo khi khóa hoặc chuyển vai trò.
- **Roles & Permissions (`/admin/roles`):** Ma trận quyền chỉ đọc đồng bộ với `identity-service/src/config/rbac.js` (39 permission × 7 vai trò gồm `GUEST`), có chú thích tách biệt giữa phạm vi Frontend UX Guard và Backend enforcement. Không tạo chức năng sửa quyền giả.
- **Notification Center (`/notifications`, `/admin/notifications` & Dropdown):** Lọc theo trạng thái (`Tất cả` / `Chưa đọc` / `Đã đọc`) và loại sự kiện, đọc `/unread-count`, đánh dấu từng thông báo hoặc `PATCH /notifications/read-all` với fallback an toàn trong test/mock, giữ đồng bộ realtime WebSocket & sự kiện cross-tab/in-app.
- **Audit Logs (`/admin/audit-logs`):** Bộ lọc action, actor UUID (validate UUID ở client trước khi gửi), target type/ID, khoảng thời gian `Asia/Ho_Chi_Minh`, sao chép `Request ID`, Drawer xem chi tiết JSON metadata (`target`, `metadata`).
- **System Settings (`/admin/settings`):** Chỉnh sửa 11 khóa cấu hình allow-listed chia nhóm Tổng quan & Chính sách đặt phòng, validate dữ liệu, thanh Sticky Bar cảnh báo thay đổi chưa lưu, đồng bộ ngay vào `PublicSettingsContext` để Footer hiển thị dữ liệu mới.

---

## E. Tổng hợp Kiểm thử (Phân tách rạch ròi theo loại hình)

### E.1. Unit, Component, Integration & Contract Tests (Vitest + Testing Library — Mock Mode)
Kết quả chạy sau chỉnh sửa cuối cùng (`npm run test:run`, exit code `0`):
- **31/31 test files PASS · 144/144 tests PASS · Duration: 57.40s**
  - Bộ test mới của Platform (`rbac.test.js`, `AuthFlow.test.jsx`, `AccountPages.test.jsx`, `AdminPlatform.test.jsx`) + contract tests bổ sung (`contracts.test.js` kiểm tra lỗi `null ?? undefined` cho `avatar_url: null`) + `Header.test.jsx` (`NotificationDropdown` toggle).
  - Toàn bộ 27 bộ test hiện hữu của Booking/Rooms/Reviews/Media/Payments/Notifications/AdminLayout tiếp tục PASS 100% không thoái lui.

### E.2. Production Build & Diff Hygiene
- **`npm run build` (`vite build`):** **PASS** trong `12.33s`, 1792 modules transformed, xuất `dist/index.html`, CSS bundle `97.62 kB` (`gzip: 19.41 kB`), JS bundle `607.49 kB` (`gzip: 179.40 kB`, lưu ý chunk JS > 500 kB có thể code-split thêm ở phase sau bằng `React.lazy` nếu cần).
- **`git diff --check`:** **PASS** (exit code `0`, không có whitespace/conflict error; chỉ có cảnh báo CRLF/LF mặc định trên Windows).

### E.3. Browser Visual & Responsive Inspection (`vite preview` @ `http://127.0.0.1:4173` — Mock Mode)
Kiểm tra trực tiếp bằng Chromium trên 6 kích thước (`360x844`, `390x844`, `768x1024`, `1024x768`, `1440x900`, `1920x1080`):
- **0 console errors, 0 failed network requests (`HTTP >= 400`).**
- Kiểm chứng trực quan Home, Login, Register, 404, 403, Account Profile & Security, Notifications, Super Admin Dashboard, Users (Drawer + ConfirmDialog), Staff (role select excludes `ADMIN`), Roles, Audit Logs (Drawer), Settings (Sticky bar), và 4 Staff Portals (`/management`, `/operations/reception`, `/operations/housekeeping`, `/support`).
- **Lỗi phát hiện & đã sửa xong qua QA trình duyệt:**
  1. Di trú `localStorage` `cloudstay.mock-db.v1` cũ thiếu 4 tài khoản nhân sự demo (`src/api/mock/store.js`).
  2. Sửa tràn ngang `html` trên `/admin` ở `360px`/`390px` (do card Thành viên mới, `.ui-card__header` và bảng Booking Snapshot chưa bọc `.ui-table-scroll` / `min-width: 0`).
  3. Sửa chồng chéo breadcrumb & role pill trên mobile topbar (`<= 640px`).
  4. Sửa `LogoutHomeRedirect` để đăng xuất trên trang protected về sạch `/`, không giữ `state.from` sang user kế tiếp.
  5. Chuyển `.toast-viewport` xuống góc dưới phải (`bottom: 24px`) để không che nút `"Đọc tất cả"` của `NotificationDropdown`.
  6. Sửa căn lề dọc `<select>`, khoảng cách icon/eyebrow `/login`, căn hàng 2 cột `/account/security`, cột header căn phải `<th>`, và ngắt dòng email trong `.ui-table-scroll`.
- **Ghi chú kỹ thuật nhỏ còn lại khi auto-test Playwright:** Trên `Header` có `unreadCount` badge, `locator.click()` của Playwright đôi lúc không kích hoạt toggle trong 1 lần kiểm tra, trong khi `page.mouse.click(cx, cy)`, `mouse.down()+mouse.up()`, `Enter`, `DashboardLayout` `bell.click()`, và Vitest `fireEvent.click` đều mở/đóng `NotificationDropdown` bình thường.

### E.4. Live Real API Smoke Test (`vite dev` @ `http://localhost:5173` <-> Docker Local Backend `3001`/`3002`/`3003`)
Kiểm tra kết nối trực tiếp tới 3 container Docker (`cloudstay-local-test-identity-service-1`, `booking-service-1`, `notification-service-1`, `postgres-1` khỏe mạnh, health & ready `200 OK`):
- **CORS Preflight (`OPTIONS` với `Origin: http://localhost:5173` và header `authorization,content-type,x-request-id,idempotency-key`):** Trả `204` hợp lệ trên cả 3 cổng `3001`, `3002`, `3003`. Lưu ý: Origin `http://127.0.0.1:5173` không nằm trong `ALLOWED_ORIGINS` của Identity/Notification nên cần mở Vite dev ở `http://localhost:5173`.
- **Luồng E2E thực tế trên PostgreSQL 17:**
  - `GET /api/v1/settings/public` (`3001`) -> `200`, Footer hiển thị settings thật và không có nhãn Mock Mode.
  - `GET /api/v1/rooms` & `/media` (`3002`) -> `200`.
  - `/login` ẩn hoàn toàn demo chips; gửi sai mật khẩu -> `POST /api/v1/auth/login` trả `401` hiển thị lỗi inline an toàn.
  - `POST /api/v1/auth/register` (`smoke.<ts>@cloudstay.local`) -> `201`, tự chuyển về `/login` với email điền sẵn (trường Phone ẩn đúng theo strict schema).
  - Đăng nhập -> `POST /api/v1/auth/login` (`200`) + `GET /api/v1/users/me` (`200`).
  - `/account`: `PATCH /api/v1/users/me` (`200`), reload trang (`F5`) xác nhận `phone: "090 555 1234"` và `preferred_language: "en"` lưu thật trong PostgreSQL.
  - `/account/security`: nhập sai mật khẩu hiện tại -> `401` giữ nguyên phiên ở `/account/security`; nhập đúng -> `PATCH /api/v1/users/me/password` (`200`), tự điều hướng về `/login` kèm thông báo thu hồi phiên; đăng nhập lại bằng mật khẩu mới thành công (`200`).
  - `/notifications`: `GET /api/v1/notifications/unread-count` & `GET /api/v1/notifications` (`3003`) -> `200`.
  - `/admin` bằng tài khoản CUSTOMER: chặn đúng với trang `403 ForbiddenPage`.
  - **Phạm vi Real API chưa chạy live trên trình duyệt:** Các màn hình nội bộ Super Admin (`/admin`, `/admin/users`, `/admin/staff`, `/admin/audit-logs`, `/admin/settings`) chưa được test với token `ADMIN` sống trên Docker local vì `.env.docker.local` tắt `SEED_DEMO_ACCOUNTS` và Phase 2 không can thiệp dữ liệu hay mã nguồn Backend; các endpoint Admin này đã được phủ bằng Vitest HTTP contract tests (`src/api/http/contracts.test.js`) đối chiếu trực tiếp controller Backend.

---

## F. Phát hiện phía Backend (Không tự ý sửa — Ghi nhận cho Khánh)

1. **Phân quyền ở `booking-service`:** Kiểm tra read-only `D:\aecloud\cloud-room-booking\services\booking-service\src\routes\index.js` cho thấy các endpoint `/api/v1/admin/*` của Booking Service hiện vẫn chỉ kiểm tra `requireRole("ADMIN")`. Nếu Hiền/Nam kết nối Portal `MANAGER` hoặc `RECEPTIONIST` tới Booking Service ở môi trường thật, Backend của Booking Service cần được mở rộng role theo `ROLE-PERMISSION-MATRIX.md`.
2. **CORS & Windows Localhost:** Docker local mở `ALLOWED_ORIGINS` cho `http://localhost:5173` và bind `127.0.0.1:3001..3003`. Một số CLI PowerShell trên Windows giải phân giải `localhost` sang IPv6 `[::1]` bị timeout trong khi trình duyệt/Node fallback sang IPv4 bình thường; khi kiểm tra bằng PowerShell nên dùng `127.0.0.1`, còn mở trình duyệt Frontend nên dùng `http://localhost:5173`.

---

## G. Hướng dẫn chạy kiểm tra lại cho Project Lead

```powershell
# 1. Chạy unit, component và HTTP contract tests (Mock Mode)
npm run test:run

# 2. Kiểm tra production build (Mock Mode mặc định nếu không set VITE_USE_MOCK_API=false)
npm run build

# 3. Trải nghiệm giao diện Mock Mode đủ 6 vai trò (Customer, Admin, Manager, Lễ tân, Buồng phòng, Hỗ trợ)
npx vite preview --host localhost --port 4173

# 4. Chạy Real API Mode với Docker local đang bật (đọc .env.development.local)
npm run dev -- --host localhost --port 5173
```
