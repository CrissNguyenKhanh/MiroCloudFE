# CloudStay 2.0 — Platform API Integration & Mock Parity

> **Verified Against:** `D:\aecloud\cloud-room-booking` (`identity-service`, `notification-service`, `booking-service`)  
> **Frontend Modules:** `src/api/config.js`, `src/api/client.js`, `src/api/http/mapping.js`, `src/api/http/identity.js`, `src/api/http/notifications.js`, `src/api/mock/store.js`, `src/api/mock/mockAdapter.js`

---

## 1. HTTP Client Behavior (`src/api/client.js` & `src/api/config.js`)

- **Default Timeout:** `DEFAULT_REQUEST_TIMEOUT_MS = 30_000` (overridable via `VITE_API_TIMEOUT_MS`).
- **Headers Attached Automatically:**
  - `Accept: application/json`
  - `X-Request-Id: <crypto.randomUUID()>` on every request (matched against backend `request_id` and audit logs)
  - `Content-Type: application/json` (omitted for `FormData`)
  - `Authorization: Bearer <token>` when session token exists and `!options.skipAuth`
- **Cancellation:** Supports `options.signal` (`AbortSignal`), rejecting with `ApiError(code: 'ABORTED', status: 0)` separately from `TIMEOUT`.
- **Envelope Handling:** Preserves `{ data, meta, ...extra }` on collection responses, unwraps `{ data: entity }` on single-resource responses.
- **401 / 403 / 409 / 429 Session Handling:**
  - Parses JSON before clearing session on `401`.
  - **Does NOT clear session** on `401 INVALID_CREDENTIALS` or `401 INVALID_CURRENT_PASSWORD` (wrong login or wrong current password during password update).
  - **Clears session & notifies user** via `cloudstay:unauthorized` on `401` session errors (`SESSION_REVOKED`, expired/invalid token) and `403 ACCOUNT_LOCKED` (when an active token was present).
  - Maps `404`, `409` (`EMAIL_ALREADY_EXISTS`, `SELF_LOCK_FORBIDDEN`, `SELF_ROLE_CHANGE_FORBIDDEN`, `LAST_ADMIN_PROTECTED`, `ADMIN_PROTECTED`, `NOT_STAFF_ACCOUNT`), `429` (`RATE_LIMITED`), `5xx`, `TIMEOUT`, and `NETWORK_ERROR` to safe Vietnamese `ApiError` messages without leaking stack traces.

---

## 2. Identity Service Endpoints (`src/api/http/identity.js`, Port `3001`)

| Adapter Method | HTTP Endpoint | Request Payload / Query Contract | Normalized Response / Notes |
|---|---|---|---|
| `register(payload)` | `POST /api/v1/auth/register` | Strict `{ email, password, full_name }` (`phone` omitted in Real API Mode) | `{ accessToken: null, user, registrationSucceeded: true, requiresLogin: true }` (`201`) |
| `login(payload)` | `POST /api/v1/auth/login` | `{ email, password }` -> auto-calls `GET /api/v1/users/me` | `{ accessToken, tokenType, expiresIn, user }` |
| `me()` | `GET /api/v1/users/me` | Bearer JWT | Normalized user (`role` normalized via `normalizeRole`) |
| `updateMe(patch)` | `PATCH /api/v1/users/me` | Pick-defined fields from `{ full_name, phone, avatar_url, preferred_language }` (`null` preserved when clearing `phone` or `avatar_url`) | Updated normalized user |
| `changePassword(payload)` | `PATCH /api/v1/users/me/password` | `{ current_password, new_password }` | `{ updated: true, reauthenticationRequired: true }`; bumps backend `session_version` |
| `getPublicSettings()` | `GET /api/v1/settings/public` | `skipAuth: true`, `skipUnauthorizedHandler: true` | Public hotel name, hotline, email, address, timezone, check-in/out times, public policies |
| `adminListUsers(filters, options)` | `GET /api/v1/admin/users` | Query `{ q?, role?, status?, sort?, page?, limit? }`, supports `AbortSignal` | `{ data: User[], meta: { page, limit, total } }` |
| `adminGetUser(id)` | `GET /api/v1/admin/users/:id` | UUID id | Normalized user |
| `updateUserStatus(id, status)` | `PATCH /api/v1/admin/users/:id/status` | `{ status: 'ACTIVE' \| 'LOCKED' }` | Updated user (`409 SELF_LOCK_FORBIDDEN` if self) |
| `updateUserRole(id, role)` | `PATCH /api/v1/admin/users/:id/role` | `{ role: toApiRole(role) }` | Updated user (`409 SELF_ROLE_CHANGE_FORBIDDEN \| LAST_ADMIN_PROTECTED`) |
| `createStaff(payload)` | `POST /api/v1/admin/staff` | `{ email, password, full_name, role (4 STAFF_ROLES), preferred_language, phone? }` | Created staff user (`201`) |
| `updateStaff(id, patch)` | `PATCH /api/v1/admin/staff/:id` | `{ full_name?, phone?, preferred_language?, role?, status? }` | Updated staff user (`409 ADMIN_PROTECTED \| NOT_STAFF_ACCOUNT \| SELF_LOCK_FORBIDDEN`) |
| `getDashboard(filters)` | `GET /api/v1/admin/dashboard` | Query `{ days? }` | Normalized `summary`, `roleBreakdown`, `registrationsByDay`, `recentUsers`, `recentAuditLogs`, `notifications: { unreadCount, available }` |
| `listAuditLogs(filters, options)` | `GET /api/v1/admin/audit-logs` | Query `{ action?, actor_id? (UUID), target_type?, target_id?, from?, to?, page?, limit? }`, supports `AbortSignal` | `{ data: AuditLog[], meta }` |
| `listAdminSettings()` | `GET /api/v1/admin/settings` | Admin JWT | `{ data: AdminSetting[] }` |
| `updateAdminSettings(updates)` | `PATCH /api/v1/admin/settings` | Strictly allow-listed 11 setting keys (e.g. `hotel_name`, `public_policies`) | Updated settings list |

---

## 3. Notification Service Endpoints (`src/api/http/notifications.js`, Port `3003`)

| Adapter Method | Endpoint | Notes |
|---|---|---|
| `mine(filters)` | `GET /api/v1/notifications?status=&type=&page=&limit=` | Filters: `status` (`all \| read \| unread`), `type`, `page`, `limit` |
| `unreadCount()` | `GET /api/v1/notifications/unread-count` | Returns numeric unread count (`0` fallback) |
| `markRead(id)` | `PATCH /api/v1/notifications/:id/read` | Returns updated notification |
| `markAllRead()` | `PATCH /api/v1/notifications/read-all` | Single atomic endpoint; returns `{ updatedCount, unreadCount, failedCount: 0, failures: [] }` |
| Realtime WebSocket | `ws://localhost:3003/ws` | `AUTH` / `AUTH_OK` handshake, listens for `NOTIFICATION_CREATED` with `audience: 'USER' \| 'ADMIN'` |

---

## 4. Mock Mode & `localStorage` Parity (`src/api/mock/`)

- **Demo Accounts (`src/data/mockData.js`):** All 6 canonical roles are seeded (`guest@cloudstay.vn`, `admin@cloudstay.vn`, `manager@cloudstay.vn`, `receptionist@cloudstay.vn`, `housekeeping@cloudstay.vn`, `support@cloudstay.vn`). Demo credentials are rendered **only** in Mock Mode (`isMockMode === true`).
- **Mock DB Auto-Migration (`src/api/mock/store.js`):** `migrateSavedState()` upgrades older `cloudstay.mock-db.v1` snapshots (`seedRevision: 2`) by merging missing seeded staff accounts, default audit logs, and system settings while preserving existing rooms/bookings.
- **CORS & Host Resolution Note for Local Windows Testing:** Docker local services map ports to `127.0.0.1` (`ALLOWED_ORIGINS` configured for `http://localhost:5173`). Always run Vite dev server at `http://localhost:5173` (not `127.0.0.1:5173`) when testing Real API Mode so `Origin` matches CORS preflight checks (`OPTIONS` `204` allowing `x-request-id`, `idempotency-key`).
