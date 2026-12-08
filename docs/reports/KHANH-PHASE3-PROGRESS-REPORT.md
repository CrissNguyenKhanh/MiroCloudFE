# CLOUDSTAY 2.0 — BÁO CÁO TIẾN ĐỘ PHASE 3 (KHÁNH — FRONTEND)

- **Phạm vi chính thức**: Sheet `04 Khanh` (`K01–K20`) trong `CloudStay_2.0_Phan_cong_nhom.xlsx`
- **Repository**: `d:\aecloud\MiroCloudFE` (branch hiện tại: `fix/full-ui-typography-responsive`)
- **Nguyên tắc Phase 3**: Giữ nguyên Frontend Foundation & Design System; kết nối Backend thật (`identity-service` + `notification-service` trên PostgreSQL local) đồng thời giữ đồng bộ mock adapter khi chạy offline; không mở rộng ra ngoài K01–K20; chưa commit/push/merge/deploy.

---

## 1. Hạng mục đã triển khai & sửa lỗi phát sinh trong Phase 3

### 1.1. K13 & K14 — Customer Support Center tích hợp Quản lý khiếu nại
- **HTTP API & Mock Parity**:
  - Tạo [support.js](file:///d:/aecloud/MiroCloudFE/src/api/http/support.js) và đăng ký vào [index.js](file:///d:/aecloud/MiroCloudFE/src/api/http/index.js).
  - Cập nhật dữ liệu mẫu & mock adapter trong [mockData.js](file:///d:/aecloud/MiroCloudFE/src/data/mockData.js), [store.js](file:///d:/aecloud/MiroCloudFE/src/api/mock/store.js) (`seedRevision: 3`), [mockAdapter.js](file:///d:/aecloud/MiroCloudFE/src/api/mock/mockAdapter.js) (đồng bộ RBAC & ownership).
- **Giao diện & Luồng người dùng**:
  - [supportConfig.js](file:///d:/aecloud/MiroCloudFE/src/features/platform/support/supportConfig.js): phân loại yêu cầu (`BOOKING`, `PAYMENT`, `ACCOUNT`, `SERVICE`, `COMPLAINT`, `OTHER`), mức ưu tiên (`LOW`, `NORMAL`, `HIGH`, `URGENT`), trạng thái (`OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`).
  - [TicketDetailDrawer.jsx](file:///d:/aecloud/MiroCloudFE/src/features/platform/support/TicketDetailDrawer.jsx): drawer chi tiết ticket, chuỗi hội thoại phản hồi, lịch sử xử lý (`history`), thao tác tiếp nhận/cập nhật trạng thái cho `SUPPORT`/`ADMIN`.
  - [CustomerSupportPage.jsx](file:///d:/aecloud/MiroCloudFE/src/features/platform/support/CustomerSupportPage.jsx): khách hàng tạo yêu cầu/khiếu nại, lọc danh sách và theo dõi phản hồi tại `/account/support`.
  - [SupportManagementView.jsx](file:///d:/aecloud/MiroCloudFE/src/features/platform/support/SupportManagementView.jsx) & [SupportPortalPage.jsx](file:///d:/aecloud/MiroCloudFE/src/features/platform/support/SupportPortalPage.jsx): cổng xử lý của `SUPPORT` tại `/support` (tương thích `<h1>Cổng Hỗ trợ Khách hàng</h1>`).
  - [AdminSupportPage.jsx](file:///d:/aecloud/MiroCloudFE/src/pages/admin/AdminSupportPage.jsx): màn hình `ADMIN` theo dõi và quản lý yêu cầu tại `/admin/support`.

### 1.2. K17 — FAQ & Nội dung Website cơ bản (CMS + Help Center)
- **HTTP API & Mock Parity**:
  - Tạo [content.js](file:///d:/aecloud/MiroCloudFE/src/api/http/content.js) kết nối Public API (`/api/v1/faqs`, `/api/v1/contents`) và Admin CMS API (`/api/v1/admin/faqs*`, `/api/v1/admin/contents*`).
- **Giao diện**:
  - [HelpCenterPage.jsx](file:///d:/aecloud/MiroCloudFE/src/pages/HelpCenterPage.jsx): trang công khai `/help` cho Guest & Customer tra cứu FAQ (lọc theo danh mục/từ khóa) và đọc chính sách khách sạn từ Backend thật.
  - [AdminFaqContentPage.jsx](file:///d:/aecloud/MiroCloudFE/src/pages/admin/AdminFaqContentPage.jsx): màn hình `/admin/faq` để `ADMIN` tạo, sửa, ẩn/hiển thị, xóa FAQ và quản lý nội dung chính sách cơ bản.
- **Điều hướng & Styling**:
  - Cập nhật [moduleRegistry.jsx](file:///d:/aecloud/MiroCloudFE/src/routes/moduleRegistry.jsx), [App.jsx](file:///d:/aecloud/MiroCloudFE/src/App.jsx), [navigation.js](file:///d:/aecloud/MiroCloudFE/src/shared/config/navigation.js), [Header.jsx](file:///d:/aecloud/MiroCloudFE/src/components/common/Header.jsx), [Footer.jsx](file:///d:/aecloud/MiroCloudFE/src/components/common/Footer.jsx), [AdminAuditLogsPage.jsx](file:///d:/aecloud/MiroCloudFE/src/pages/admin/AdminAuditLogsPage.jsx), [platform.css](file:///d:/aecloud/MiroCloudFE/src/styles/platform.css).

### 1.3. Sửa lỗi thực tế phát hiện trong lúc kiểm thử Browser E2E
- **Lỗi React `<StrictMode>` khi đăng xuất từ route được bảo vệ**:
  - `LogoutHomeRedirect` trong [ProtectedRoute.jsx](file:///d:/aecloud/MiroCloudFE/src/routes/ProtectedRoute.jsx) trước đó dùng cleanup effect để reset `justLoggedOut`; dưới `<StrictMode>` (`main.jsx`), cleanup chạy sớm khiến cờ bị xóa trước khi chuyển về `/` và làm người dùng đăng nhập lại vai trò khác bị rơi vào `/forbidden`.
  - Đã sửa bằng `setTimeout(..., 100)` trong `logout()` của [AuthContext.jsx](file:///d:/aecloud/MiroCloudFE/src/contexts/AuthContext.jsx) và đơn giản hóa `LogoutHomeRedirect` trong [ProtectedRoute.jsx](file:///d:/aecloud/MiroCloudFE/src/routes/ProtectedRoute.jsx).
- **Lỗi link cổng làm việc theo vai trò**:
  - Sửa [AccountLayout.jsx](file:///d:/aecloud/MiroCloudFE/src/features/platform/account/AccountLayout.jsx) dùng `getDefaultRouteForRole(role)` thay cho đường dẫn cứng `/management`.
- **Cập nhật test tương ứng**:
  - Tạo [SupportAndHelp.test.jsx](file:///d:/aecloud/MiroCloudFE/src/features/platform/support/SupportAndHelp.test.jsx), cập nhật [AdminLayout.test.jsx](file:///d:/aecloud/MiroCloudFE/src/layouts/AdminLayout.test.jsx), [contracts.test.js](file:///d:/aecloud/MiroCloudFE/src/api/http/contracts.test.js), và [AuthFlow.test.jsx](file:///d:/aecloud/MiroCloudFE/src/features/platform/auth/AuthFlow.test.jsx) (bọc `<StrictMode>` trong `renderWithApp`).

---

## 2. Kết quả kiểm thử & production build sau chỉnh sửa cuối

- **Vitest (`npm run test:run`)**: **PASS** — `32 passed (32)` test files, `148 passed (148)` tests, `0` failed, `0` skipped.
- **Production build (`npm run build`)**: **PASS** — `1802 modules transformed`, built in `16.25s` (`dist/index.html 0.66 kB`, `dist/assets/index-DGV-sTiw.css 99.79 kB`, `dist/assets/index-CA8u8wec.js 676.86 kB`).
- **Live Browser E2E (`http://localhost:5173` <-> Docker PostgreSQL 17)**:
  - Xác minh không có HTTP error `>= 400` trên API localhost.
  - Kiểm thử luồng `CUSTOMER` tạo ticket (`/account/support`) -> `SUPPORT` tiếp nhận & phản hồi (`/support`) -> `CUSTOMER` nhận & phản hồi lại -> `SUPPORT` giải quyết & đóng ticket (`SUP-44E028`).
  - Kiểm thử luồng `ADMIN` quản lý FAQ/Chính sách (`/admin/faq`: tạo, ẩn/hiện, kiểm tra ẩn-hiện thực tế trên `/help` dưới quyền `GUEST`, xóa sạch dữ liệu test).
  - Kiểm thử lại chuyển đổi vai trò sau đăng xuất dưới `<StrictMode>` (tất cả 6 bước PASS), kiểm thử responsive (`390x844` & `1280x800`) và các trang `/admin`, `/admin/users`, `/admin/staff`, `/admin/roles`, `/admin/audit-logs`, `/admin/settings`, `/admin/support`.

---

## 3. Bảng tiến độ K01–K20 theo sheet `04 Khanh`

| Mã | Nhiệm vụ | Mức độ | Phase | Phân loại trạng thái | Trạng thái Excel đề xuất (`04 Khanh`) | Ghi chú xác minh & phạm vi |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `K01` | Đăng ký và đăng nhập | P0 | Phase 1 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | Login/Register/Logout/Session recovery + sửa lỗi chuyển hướng logout dưới `<StrictMode>`. |
| `K02` | Đăng nhập Google | P2 | Phase 3 | Tạm hoãn | `Chưa làm` | Tạm hoãn theo chỉ thị Phase 3. |
| `K03` | Quên và đổi mật khẩu | P1 | Phase 3 | Triển khai 1 phần / Chưa hoàn thành | `Đang làm` | **Đã triển khai + kiểm thử thực tế**: đổi mật khẩu (`/account/security`). **Chưa hoàn thành**: quên mật khẩu, giữ nguyên chưa mở rộng theo chỉ thị Phase 3. |
| `K04` | Hồ sơ cá nhân | P0 | Phase 2 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | Trang `/account` cập nhật hồ sơ qua Backend thật, giữ nguyên RBAC. |
| `K05` | Avatar và liên hệ | P1 | Phase 3 | Triển khai 1 phần / Chưa hoàn thành | `Đang làm` | **Đã triển khai + kiểm thử thực tế**: Avatar URL + thông tin liên hệ. **Chưa hoàn thành**: upload file ảnh, giữ nguyên chưa mở rộng theo chỉ thị Phase 3. |
| `K06` | Phân quyền 7 vai trò | P0 | Phase 1 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | Route guard theo 6 role đăng nhập + `GUEST`, menu điều hướng theo quyền. |
| `K07` | Super Admin Dashboard | P0 | Phase 2 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | `/admin` đã kiểm thử trên API thật & Browser E2E. |
| `K08` | Quản lý tài khoản/nhân viên | P0 | Phase 2 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | `/admin/users` và `/admin/staff` chạy API thật, tạo/khóa/mở/tìm kiếm thành công. |
| `K09` | Quản lý quyền truy cập | P0 | Phase 1 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | `/admin/roles` + kiểm thử 403/ownership. |
| `K10` | AI Hotel Assistant | P1 | Phase 3 | Tạm hoãn | `Chưa làm` | Tạm hoãn theo chỉ thị Phase 3. |
| `K11` | Gợi ý thông minh | P2 | Phase 3 | Tạm hoãn | `Chưa làm` | Tạm hoãn theo chỉ thị Phase 3. |
| `K12` | Live Chat | P2 | Phase 3 | Tạm hoãn | `Chưa làm` | Tạm hoãn theo chỉ thị Phase 3. |
| `K13` | Customer Support Center | P0 | Phase 2 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | `/account/support`, `/support`, `/admin/support` kiểm thử đủ luồng Customer <-> Support <-> Resolve <-> Close trên DB thật. |
| `K14` | Quản lý khiếu nại | P1 | Phase 3 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | Tích hợp trực tiếp trong Support Center (6 phân loại gồm `COMPLAINT`, ưu tiên, lịch sử, chuyển trạng thái). |
| `K15` | Notification Center | P0 | Phase 2 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | Notification dropdown & Notification center kết nối API thật + unread/mark-read. |
| `K16` | Notification realtime | P0 | Phase 2 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | WebSocket client `notificationSocket.js` xác thực JWT và lọc audience. |
| `K17` | FAQ và nội dung website | P1 | Phase 3 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | `/admin/faq` & `/help` kết nối API thật; ẩn/hiện đồng bộ ngay giữa Admin CMS và Guest Help Center. |
| `K18` | Cài đặt hệ thống | P1 | Phase 3 | Đã triển khai + Đã kiểm thử thực tế | `Hoàn thành` | `/admin/settings` & `PublicSettingsContext` đồng bộ từ API thật. |
| `K19` | Đa ngôn ngữ | P2 | Phase 4 | Tạm hoãn | `Chưa làm` | Tạm hoãn theo chỉ thị Phase 3. |
| `K20` | Tích hợp và triển khai | P0 | Phase 4 | Chờ tích hợp / Chưa deploy (Bị chặn quy trình nhóm) | `Bị chặn` | Phần Frontend của Khánh đã build & test PASS; đang chờ merge/tích hợp với phần của Thạch, Hiền, Nam và bước deploy. |

---

## 4. Hạng mục tạm hoãn & ngoài roadmap giữ nguyên chờ Lead quyết định

1. **Đã tạm hoãn**: `K02`, `K10`, `K11`, `K12`, `K19`, Announcement Center, Support Analytics nâng cao, Customer Satisfaction System, Admin Quick Search, Activity Timeline nâng cao.
2. **Đã hoàn thành trước đó (ngoài phạm vi hẹp `K01–K20`, giữ nguyên để Lead quyết định)**:
   - [AdminAuditLogsPage.jsx](file:///d:/aecloud/MiroCloudFE/src/pages/admin/AdminAuditLogsPage.jsx) (`/admin/audit-logs`)
   - `DesignSystemShowcasePage` (`/dev/ui`, chỉ bật ở môi trường `DEV`)
   - [PortalWorkspacePage.jsx](file:///d:/aecloud/MiroCloudFE/src/features/platform/portal/PortalWorkspacePage.jsx) (shell điều hướng `/management`, `/operations/reception`, `/operations/housekeeping` cho vai trò của Hiền và Nam)
