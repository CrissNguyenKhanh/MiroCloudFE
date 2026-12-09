# Hiền Commerce — Frontend checkpoint

Branch: `integration/hien-commerce`. Baseline `c6768be4be6d46dd2236c297960ac4f3a2d4bd89`; source Hiền `5ea463084ed0548664aa61ca60da4cfd30587769`. Tiếp tục merge có sẵn của Antigravity; không nhập Operations cũ từ integration-candidate.

Đã tích hợp catalog/order/management/billing/membership/loyalty/tier/refund/invoice/voucher/promotion/revenue vào auth/API/RBAC và layout hiện có. Customer Commerce dùng AccountLayout, staff dùng DashboardLayout. Giữ Operations routes/N15, Support/Admin, LogoutResetWatcher, navigation và session revocation của baseline.

App/Header/API client/config/http index/MyBookings conflicts được kết hợp; bookings adapter và date formatter cũng được review. Đã thêm684 thông điệp VI/EN không rỗng có parity/interpolation, nhãn/status/date/currency/validation/error/pagination/CSV động theo locale và cỡ chữ/phần đệm phù hợp dashboard. Không dùng mock API để che lỗi live.

## Bằng chứng 2026-12-09

- Production build source cuối: PASS với Node heap512MB. Heap192MB trước đó OOM; còn warning chunk chính >500KB.
- Full Vitest source cuối: 287/287 PASS, 0 FAIL, 59/59 file trên fork pool1 worker. Lượt vmThreads trước đó lỗi window.location ở test baseline Google; không sửa/skip test Google. Nhãn VI action được giữ nguyên theo baseline. Leader đã ủy quyền tiếp tục nên lượt full rerun hoàn tất.
- Local Browser real API/Docker: 64 route/access check, đủ7 role, 0 pageerror trong3 batch hoàn tất. Customer actual login→voucher booking→MOCK payment→Receptionist check-in→Customer đặt2 suất dịch vụ→Receptionist nhận/bắt đầu/hoàn tất→billing140000→voucher transfer giữ snapshot90000→checkout→Manager issue room invoice90000→revenue.
- Browser responsive390px: paid booking, catalog, staff billing không tràn ngang. Revenue table đổi EN/VI/EN không reload; cỡ h1 Commerce dashboard32px. Screenshots giữ local tại `output/playwright/`.
- DB đối chiếu sau Browser: đúng phòng đích/CHECKED_OUT, voucher/promotion/snapshot giữ nguyên, một đơn dịch vụ50000 completed, một room invoice90000, một earn9 điểm.
- BE QA: 248 unit PASS +5 PG harness PASS; 13 DB groups PASS;20 API groups PASS;5 real WebSocket groups PASS. JSON chi tiết ở repo BE `docs/HIEN-*-RESULTS.json`.

Route smoke không có nghĩa là mọi form đã bấm. Refund/cancellation, housekeeping/maintenance writes, IDOR và revocation đã kiểm bằng API; Live Chat/Notification thật kiểm bằng WebSocket harness. Không coi kết quả local là Cloud E2E.

## Chạy local và bàn giao

FE real API đang chạy http://127.0.0.1:5175; Identity/Booking/Notification QA3101/3102/3103. Dùng `VITE_USE_MOCK_API=false`, các VITE_*_API_URL trỏ loopback QA và `VITE_SERVICE_CATALOG_IMAGE_HOSTS` khớp BE `SERVICE_CATALOG_IMAGE_HOSTS`. Không đưa owner DB URL hoặc lab/demo fixtures vào runtime production.

`npm run build` heap512MB đã PASS. Full `npm run test:run -- --pool=forks --maxWorkers=1 --testTimeout=15000 --hookTimeout=15000` đã PASS. Sau bổ sung lỗi refund cuối, targeted locale regression và production build cũng PASS.

Handover đầy đủ, mapping009–017, runner exact Neon allowlist và maintenance-window release plan nằm ở repo BE `docs/HIEN-INTEGRATION-HANDOVER.md` và `HIEN-RELEASE-RUNBOOK.md`. Binary Nam cũ không transfer được booking có ưu đãi trên schema17; giữ maintenance cho đến khi BE mới được kiểm tra.

**HIEN NOT READY FOR RELEASE**: Cloud E2E Stage3.4–5/ADMIN còn thiếu và chưa được phép write/deploy production. Local FE regression đã PASS. Direct Neon hostname cần đối chiếu Console trước khi chọn sử dụng; pooled hostname đã được Leader xác minh. Chưa push/main/deploy/migration hoặc write production.

Giữ nguyên ba tệp ui-review untracked của Antigravity. Browser artifacts được ignore; private synthetic QA config/code/log/fixtures ở `D:/rms/cloudstay-work/` không commit. Merge checkpoint FE: `b53eb0040f5d3a212f7fd77f1e1c26fa2db24bae`; code checkpoint sau QA: `058c766f8f876d3624d6d95913a09a980eaced00`. BE merge: `d62524f3ac66a7afd289aea710aad4629a162025`; BE code checkpoint: `499919ec03323dc7aea3eb6eec653ef754ab245c`. Không còn conflict; các commit hồ sơ sau đây không thay đổi runtime code.
