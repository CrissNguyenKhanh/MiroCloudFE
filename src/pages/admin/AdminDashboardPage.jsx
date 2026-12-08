import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  BedDouble,
  Bell,
  BookOpenCheck,
  LockKeyhole,
  RefreshCcw,
  ShieldCheck,
  UserCheck,
  UserCog,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, isMockMode } from "../../api";
import { getErrorMessage } from "../../api/errors";
import StatusBadge from "../../components/common/StatusBadge";
import PaymentStatusBadge from "../../components/payments/PaymentStatusBadge";
import { formatDateTime as formatLocalizedDateTime } from "../../i18n/format";
import { ACCOUNT_ROLES, getRoleMeta } from "../../shared/auth/rbac";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  PageHeader,
  RoleBadge,
  Select,
  SkeletonCards,
  StatCard,
} from "../../shared/ui";
import { formatCurrency, formatDateVN } from "../../utils/date";

function formatDateTime(value) {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date(value));
  } catch {
    return "—";
  }
}

function RegistrationChart({ points = [] }) {
  if (!points.length) {
    return (
      <EmptyState
        title="Chưa có đăng ký mới trong khoảng thời gian này"
        message="Biểu đồ sẽ hiển thị khi có tài khoản được tạo trong chu kỳ đang chọn."
      />
    );
  }

  const width = 560;
  const height = 180;
  const padX = 26;
  const padY = 20;
  const maxVal = Math.max(1, ...points.map((p) => p.count));

  const coords = points.map((point, index) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (index / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - (point.count / maxVal) * (height - padY * 2);
    return { ...point, x, y };
  });

  const linePath = coords
    .map((p, index) => `${index === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`;

  return (
    <div className="spark-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Biểu đồ đăng ký tài khoản theo ngày">
        <defs>
          <linearGradient id="regGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c5a572" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#c5a572" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#e2dfd6"
          strokeWidth="1"
        />
        {coords.length > 1 && <path d={areaPath} fill="url(#regGradient)" />}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#142c3c"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {coords.map((p) => (
          <g key={p.date}>
            <circle cx={p.x} cy={p.y} r="4" fill="#c5a572" stroke="#142c3c" strokeWidth="1.5" />
            <title>{`${p.date}: ${p.count} tài khoản`}</title>
          </g>
        ))}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--cs-text-secondary)", marginTop: 6 }}>
        <span>{points[0]?.date}</span>
        <span>Tổng trong kỳ: {points.reduce((sum, p) => sum + p.count, 0)} đăng ký</span>
        <span>{points[points.length - 1]?.date}</span>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const { t, i18n } = useTranslation(["admin", "common"]);
  const [days, setDays] = useState(30);
  const [platform, setPlatform] = useState(null);
  const [platformStatus, setPlatformStatus] = useState("loading");
  const [platformError, setPlatformError] = useState("");

  const [bookingSnapshot, setBookingSnapshot] = useState({
    rooms: [],
    bookings: [],
    bookingsMeta: null,
    available: false,
    error: "",
  });

  const loadDashboard = useCallback(async () => {
    setPlatformStatus("loading");
    setPlatformError("");

    const [dashRes, roomsRes, bookingsRes] = await Promise.allSettled([
      api.identity.getDashboard({ days }),
      api.rooms.adminList(),
      api.bookings.adminList({ page: 1, limit: 5 }),
    ]);

    if (dashRes.status === "fulfilled") {
      setPlatform(dashRes.value);
      setPlatformStatus("success");
    } else {
      setPlatformError(getErrorMessage(dashRes.reason, "Không thể tải thống kê nền tảng."));
      setPlatformStatus("error");
    }

    if (roomsRes.status === "fulfilled" && bookingsRes.status === "fulfilled") {
      setBookingSnapshot({
        rooms: roomsRes.value.data ?? [],
        bookings: bookingsRes.value.data ?? [],
        bookingsMeta: bookingsRes.value.meta ?? null,
        available: true,
        error: "",
      });
    } else {
      setBookingSnapshot((current) => ({
        ...current,
        available: false,
        error: "Không thể tải tóm tắt phòng/booking từ Booking Service.",
      }));
    }
  }, [days]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const summary = platform?.summary;
  const roleBreakdown = platform?.roleBreakdown ?? {};
  const maxRoleCount = Math.max(1, ...Object.values(roleBreakdown));

  return (
    <div className="admin-page platform-stack">
      <PageHeader
        eyebrow={i18n.resolvedLanguage?.startsWith("en") ? "Platform & Administration" : "Platform & Administration"}
        title={i18n.resolvedLanguage?.startsWith("en") ? "System Overview" : "Tổng quan hệ thống"}
        description={
          i18n.resolvedLanguage?.startsWith("en")
            ? "Account metrics, role distribution, audit logs from Identity Service, and live room inventory."
            : "Số liệu tài khoản, phân bổ vai trò, nhật ký quản trị từ Identity Service và tình trạng kho phòng hiện hành."
        }
        meta={
          <Badge tone={isMockMode ? "warning" : "success"}>
            {isMockMode ? "Mock Mode" : "Real API"}
          </Badge>
        }
        actions={(
          <>
            <div style={{ width: 145 }}>
              <Select
                aria-label={i18n.resolvedLanguage?.startsWith("en") ? "Statistics window" : "Khoảng thời gian thống kê"}
                value={String(days)}
                onChange={(event) => setDays(Number(event.target.value))}
                options={[
                  { value: "7", label: i18n.resolvedLanguage?.startsWith("en") ? "Last 7 days" : "7 ngày qua" },
                  { value: "30", label: i18n.resolvedLanguage?.startsWith("en") ? "Last 30 days" : "30 ngày qua" },
                  { value: "90", label: i18n.resolvedLanguage?.startsWith("en") ? "Last 90 days" : "90 ngày qua" },
                ]}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadDashboard}
              leftIcon={<RefreshCcw size={15} aria-hidden="true" />}
            >
              {t("common:app.refresh")}
            </Button>
          </>
        )}
      />

      {platformStatus === "loading" && <SkeletonCards count={4} />}
      {platformStatus === "error" && (
        <ErrorState message={platformError} onRetry={loadDashboard} />
      )}
      {platformStatus === "success" && summary && (
        <>
          <section className="ui-stat-grid" aria-label={t("admin:dashboard.eyebrow")}>
            <StatCard
              label={i18n.resolvedLanguage?.startsWith("en") ? t("admin:dashboard.totalUsers") : "Tổng số tài khoản"}
              value={summary.totalUsers}
              sublabel={`${summary.totalAdmins} Super Admin`}
              icon={<UsersRound size={19} />}
              tone="navy"
            />
            <StatCard
              label={i18n.resolvedLanguage?.startsWith("en") ? t("admin:dashboard.customers") : "Khách hàng (Customer)"}
              value={summary.totalCustomers}
              sublabel={i18n.resolvedLanguage?.startsWith("en") ? "Public guest accounts" : "Tài khoản lưu trú công khai"}
              icon={<UserCheck size={19} />}
              tone="info"
            />
            <StatCard
              label={i18n.resolvedLanguage?.startsWith("en") ? t("admin:dashboard.staff") : "Nhân sự khách sạn"}
              value={summary.totalStaff}
              sublabel="Manager · Reception · Housekeeping · Support"
              icon={<UserCog size={19} />}
              tone="gold"
            />
            <StatCard
              label={i18n.resolvedLanguage?.startsWith("en") ? t("admin:dashboard.activeUsers") : "Trạng thái kích hoạt"}
              value={summary.activeUsers}
              sublabel={
                i18n.resolvedLanguage?.startsWith("en")
                  ? `${summary.lockedUsers} locked accounts`
                  : `${summary.lockedUsers} tài khoản đang bị khóa`
              }
              icon={summary.lockedUsers > 0 ? <LockKeyhole size={19} /> : <ShieldCheck size={19} />}
              tone={summary.lockedUsers > 0 ? "danger" : "success"}
            />
          </section>

          <div className="platform-grid-2">
            <Card>
              <CardHeader
                eyebrow="Phân quyền RBAC"
                title="Phân bố theo 6 vai trò"
                subtitle="Số lượng tài khoản thực tế trong Identity Service."
                actions={
                  <Link className="text-link" to="/admin/roles">
                    Ma trận quyền <ArrowRight size={15} />
                  </Link>
                }
              />
              <div className="role-bars">
                {ACCOUNT_ROLES.map((roleKey) => {
                  const meta = getRoleMeta(roleKey);
                  const count = Number(roleBreakdown[roleKey]) || 0;
                  const pct = Math.round((count / maxRoleCount) * 100);
                  return (
                    <div className="role-bar" key={roleKey}>
                      <div className="role-bar__head">
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                          <RoleBadge role={roleKey} />
                          <span style={{ color: "var(--cs-text-secondary)", fontSize: "0.78rem" }}>
                            {meta?.apiValue}
                          </span>
                        </span>
                        <strong>{count}</strong>
                      </div>
                      <div className="role-bar__track">
                        <div className="role-bar__fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card>
              <CardHeader
                eyebrow="Tăng trưởng tài khoản"
                title={`Đăng ký mới (${days} ngày gần nhất)`}
                subtitle="Tổng hợp theo ngày múi giờ Asia/Ho_Chi_Minh."
                actions={(
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.8rem" }}>
                    <Bell size={15} style={{ color: "var(--cs-gold-600)" }} aria-hidden="true" />
                    <span>
                      Thông báo chưa đọc:{" "}
                      <strong>
                        {platform.notifications?.available
                          ? platform.notifications.unreadCount
                          : "Chưa khả dụng"}
                      </strong>
                    </span>
                  </div>
                )}
              />
              <RegistrationChart points={platform.registrationsByDay} />
            </Card>
          </div>

          <div className="platform-grid-2">
            <Card>
              <CardHeader
                eyebrow="Thành viên mới"
                title="Tài khoản tạo gần đây"
                actions={
                  <Link className="text-link" to="/admin/users">
                    Quản lý tài khoản <ArrowRight size={15} />
                  </Link>
                }
              />
              {platform.recentUsers?.length ? (
                <div className="platform-stack" style={{ gap: 12 }}>
                  {platform.recentUsers.map((account) => (
                    <div
                      key={account.id}
                      className="recent-user-row"
                    >
                      <div className="user-cell">
                        <Avatar
                          src={account.avatarUrl}
                          name={account.fullName}
                          email={account.email}
                          size="sm"
                        />
                        <div className="user-cell__copy">
                          <strong>{account.fullName}</strong>
                          <small>{account.email}</small>
                        </div>
                      </div>
                      <div className="recent-user-row__badges">
                        <RoleBadge role={account.role} />
                        <StatusBadge status={account.status || "active"} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title="Chưa có tài khoản mới" />
              )}
            </Card>

            <Card>
              <CardHeader
                eyebrow="Audit trail"
                title="Hoạt động quản trị gần đây"
                actions={
                  <Link className="text-link" to="/admin/audit-logs">
                    Xem nhật ký <ArrowRight size={15} />
                  </Link>
                }
              />
              {platform.recentAuditLogs?.length ? (
                <div className="platform-stack" style={{ gap: 12 }}>
                  {platform.recentAuditLogs.slice(0, 5).map((log) => (
                    <div
                      key={log.id}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                        gap: 12,
                        paddingBottom: 10,
                        borderBottom: "1px solid var(--cs-border-subtle)",
                      }}
                    >
                      <div style={{ display: "grid", gap: 3, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <Badge tone="navy">{log.action}</Badge>
                          <span style={{ fontSize: "0.82rem", color: "var(--cs-text-primary)" }}>
                            {log.actorName || log.actorEmail || "Hệ thống"}
                          </span>
                        </div>
                        <small style={{ color: "var(--cs-text-secondary)", fontSize: "0.76rem" }}>
                          Đối tượng: {log.targetType} {log.targetId ? `(${log.targetId})` : ""}
                        </small>
                      </div>
                      <time style={{ fontSize: "0.75rem", color: "var(--cs-text-muted)", whiteSpace: "nowrap" }}>
                        {formatDateTime(log.createdAt)}
                      </time>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title="Chưa có hoạt động quản trị" message="Các thao tác khóa/mở khóa, đổi quyền, cấu hình sẽ được ghi tại đây." />
              )}
            </Card>
          </div>
        </>
      )}

      {bookingSnapshot.available ? (
        <Card>
          <CardHeader
            eyebrow="Booking Service Snapshot"
            title="Phòng & Đặt phòng gần đây"
            subtitle="Dữ liệu tham chiếu từ Booking Service (không suy diễn thành doanh thu toàn hệ thống)."
            actions={(
              <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center" }}>
                <span style={{ fontSize: "0.82rem", color: "var(--cs-text-secondary)" }}>
                  <BedDouble size={14} style={{ display: "inline", verticalAlign: "middle" }} />{" "}
                  <strong>{bookingSnapshot.rooms.filter((r) => r.isBookable !== false).length}</strong>/{bookingSnapshot.rooms.length} phòng đang mở
                </span>
                <Link className="text-link" to="/admin/bookings">
                  Danh sách booking <ArrowRight size={15} />
                </Link>
              </div>
            )}
          />
          {bookingSnapshot.bookings.length > 0 ? (
            <div className="ui-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Khách</th>
                    <th>Phòng</th>
                    <th>Nhận phòng</th>
                    <th>Tổng dự kiến</th>
                    <th>Thanh toán</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {bookingSnapshot.bookings.slice(0, 5).map((booking) => (
                    <tr key={booking.id}>
                      <td><strong>{booking.code}</strong></td>
                      <td>{booking.user?.fullName || (booking.userId ? `ID ${booking.userId}` : "Không có hồ sơ")}</td>
                      <td>{booking.room?.name || booking.roomName || `ID ${booking.roomId}`}</td>
                      <td>{formatDateVN(booking.checkInDate)}</td>
                      <td>{formatCurrency(booking.totalPrice)}</td>
                      <td><PaymentStatusBadge status={booking.paymentStatus} /></td>
                      <td><StatusBadge status={booking.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="Chưa có booking" />
          )}
        </Card>
      ) : (
        bookingSnapshot.error && (
          <div className="inline-notice inline-notice--warning" role="status">
            <BookOpenCheck size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: 6 }} />
            {bookingSnapshot.error}
          </div>
        )
      )}
    </div>
  );
}
