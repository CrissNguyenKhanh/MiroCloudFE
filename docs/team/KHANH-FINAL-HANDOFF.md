# TÀI LIỆU BÀN GIAO TỔNG THỂ MODULE KHÁNH (PHASE 5 — PRE-MERGE)

> Bản đồng bộ từ tài liệu bàn giao chính tại Backend (`D:\aecloud\cloud-room-booking\docs\team\KHANH-FINAL-HANDOFF.md`).

- **Phạm vi**: Platform & Administration (`K01–K20`, sheet `04 Khanh`) — chủ động tạm hoãn kích hoạt `K02` (Google Login — code đã vô hiệu hóa an toàn khi chưa cấu hình), `K10` (AI) và `K11` (Recommendation) trong Baseline Release.
- **Backend**: `D:\aecloud\cloud-room-booking` (`feat/platform-rbac-admin`)
- **Frontend**: `D:\aecloud\MiroCloudFE` (`fix/full-ui-typography-responsive`)

---

## 1. Cổng Dịch Vụ & Lệnh Chạy Nhanh Fullstack Local

- **Frontend (`MiroCloudFE`)**: `http://localhost:5173` (`.env.development.local` cấu hình `VITE_USE_MOCK_API=false` trỏ `:3001`, `:3002`, `:3003`).
- **Backend (`cloud-room-booking`)**: `:3001` (`identity-service` + `/ws/support`), `:3002` (`booking-service`), `:3003` (`notification-service` + `/ws`), `:5434` (`postgres`), `:8025` (`mailpit`).

```powershell
# Khởi chạy Docker Backend
cd D:\aecloud\cloud-room-booking
docker compose --env-file .env.docker.local -f compose.local.yaml up -d --build

# Chạy Frontend
cd D:\aecloud\MiroCloudFE
npm run dev

# Kiểm thử FE & Build (nếu Docker đang chạy nền trên Windows, giới hạn 2 worker)
npx vitest run --maxWorkers=2
npm run build
```

---

## 2. Tài Khoản Test Chính Xác (Real PostgreSQL Local vs Mock Mode)

> **Lưu ý**: Tài khoản `@cloudstay.vn` chỉ dùng khi bật `VITE_USE_MOCK_API=true`. Khi kết nối PostgreSQL local (`VITE_USE_MOCK_API=false`), hãy đăng nhập bằng 7 tài khoản `.cloudstay.local`:

| Vai trò | Email (PostgreSQL Local) | Mật khẩu | Route mặc định |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@cloudstay.local` | `LocalAdminPass123!` | `/admin` |
| `MANAGER` | `manager@cloudstay.local` | `LocalManagerPass123!` | `/management` |
| `RECEPTIONIST` | `receptionist@cloudstay.local` | `LocalReceptPass123!` | `/operations/reception` |
| `HOUSEKEEPING` | `housekeeping@cloudstay.local` | `LocalHousePass123!` | `/operations/housekeeping` |
| `SUPPORT` | `support@cloudstay.local` | `LocalSupportPass123!` | `/support` |
| `CUSTOMER` (1) | `customer1@cloudstay.local` | `LocalCust1Pass123!` | `/` |
| `CUSTOMER` (2) | `customer2@cloudstay.local` | `LocalCust2Pass123!` | `/` |

---

## 3. Tích Hợp Mới Ở Frontend (`MiroCloudFE`) Cho Thành Viên Nhóm

- **K02 Google Login**: `src/components/auth/GoogleAuthButton.jsx`, `src/pages/GoogleCallbackPage.jsx`, route `/auth/google/callback` (sẽ tự bật khi Backend cấu hình đủ `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`).
- **K03 Quên mật khẩu**: `/forgot-password`, `/reset-password` — chạy thật với Mailpit local tại `http://127.0.0.1:8025`.
- **K05 Avatar Local Persistent**: `ProfilePage.jsx` + `resolveAvatarUrl` (`src/api/http/mapping.js`) hiển thị ảnh từ `:3001/api/v1/avatars/:fileKey` và dọn ảnh cũ khi thay/xóa.
- **K12 Live Chat Realtime**: `src/realtime/supportSocket.js`, `src/features/platform/support/LiveChatWidget.jsx` (`MainLayout.jsx`), `SupportManagementView.jsx`, `TicketDetailDrawer.jsx`.
- **K19 Đa ngôn ngữ VI / EN**: `src/i18n/{index,format}.js`, `src/i18n/locales/{vi,en}/{common,auth,account,support,admin}.json`, `LanguageSwitcher.jsx` tại `Header.jsx` & `DashboardLayout.jsx`.

---

## 4. Vùng File Cần Lưu Ý Khi Merge (`MiroCloudFE`)

- **Shared dễ xung đột nhẹ**: `src/App.jsx`, `src/main.jsx`, `src/api/http/mapping.js`, `src/api/mock/mockAdapter.js`, `src/layouts/AdminLayout.jsx`, `src/components/common/Header.jsx`.
- **Cấu hình môi trường `.env.example`**: Đã giữ nguyên `VITE_USE_MOCK_API=false` theo `origin/main` để bản production không mặc định rơi về Mock API ngoài ý muốn.
- **KHÔNG được commit**: `ui-dialog-hook-review.txt`, `ui-full-review.patch`, `ui-review.patch`, `.env.local`, `.env.development.local`, `dist/`, `node_modules/`.
