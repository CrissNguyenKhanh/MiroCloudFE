import { useCallback, useEffect, useRef, useState } from "react";
import {
  Eye,
  LockKeyhole,
  RefreshCcw,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import { api } from "../../api";
import { getErrorMessage } from "../../api/errors";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { formatDateTime as formatLocalizedDateTime } from "../../i18n/format";
import { ACCOUNT_ROLES, getRoleMeta } from "../../shared/auth/rbac";
import { useTranslation } from "react-i18next";
import {
  Avatar,
  Button,
  ConfirmDialog,
  DataTable,
  Drawer,
  FormField,
  Modal,
  PageHeader,
  Pagination,
  RoleBadge,
  SearchInput,
  Select,
  StatusBadge,
  Tooltip,
} from "../../shared/ui";

const PAGE_SIZE = 20;

const ROLE_FILTER_OPTIONS = [
  { value: "all", label: "Mọi vai trò" },
  ...ACCOUNT_ROLES.map((roleKey) => ({
    value: roleKey,
    label: `${getRoleMeta(roleKey).label} (${getRoleMeta(roleKey).apiValue})`,
  })),
];

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "Mọi trạng thái" },
  { value: "ACTIVE", label: "Hoạt động (ACTIVE)" },
  { value: "LOCKED", label: "Đã khóa (LOCKED)" },
];

const SORT_OPTIONS = [
  { value: "created_at_desc", label: "Mới nhất trước" },
  { value: "created_at_asc", label: "Cũ nhất trước" },
  { value: "full_name_asc", label: "Tên A → Z" },
  { value: "email_asc", label: "Email A → Z" },
];

function formatDate(value) {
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

export default function AdminUsersPage() {
  const { t, i18n } = useTranslation(["admin", "common"]);
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  const [searchDraft, setSearchDraft] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState("created_at_desc");
  const [page, setPage] = useState(1);

  const [detailUser, setDetailUser] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [statusTarget, setStatusTarget] = useState(null);
  const [statusPending, setStatusPending] = useState(false);
  const [statusError, setStatusError] = useState("");

  const [roleTarget, setRoleTarget] = useState(null);
  const [nextRole, setNextRole] = useState("");
  const [roleConfirmOpen, setRoleConfirmOpen] = useState(false);
  const [rolePending, setRolePending] = useState(false);
  const [roleError, setRoleError] = useState("");

  const requestIdRef = useRef(0);
  const abortRef = useRef(null);
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  // Debounce search input before triggering server-side query.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchDraft.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);

  const loadUsers = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    abortRef.current?.abort();
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    abortRef.current = controller;

    setStatus("loading");
    setError("");
    try {
      const result = await api.identity.adminListUsers(
        {
          ...(searchQuery ? { q: searchQuery } : {}),
          ...(roleFilter !== "all" ? { role: roleFilter } : {}),
          ...(statusFilter !== "all" ? { status: statusFilter } : {}),
          sort,
          page,
          limit: PAGE_SIZE,
        },
        controller ? { signal: controller.signal } : undefined,
      );
      if (requestId !== requestIdRef.current) return;
      setUsers(result.data ?? []);
      setMeta(result.meta ?? null);
      setStatus("success");
    } catch (loadError) {
      if (requestId !== requestIdRef.current || loadError?.code === "ABORTED") return;
      setError(getErrorMessage(loadError));
      setStatus("error");
    }
  }, [page, roleFilter, searchQuery, sort, statusFilter]);

  useEffect(() => {
    loadUsers();
    return () => {
      requestIdRef.current += 1;
      abortRef.current?.abort();
    };
  }, [loadUsers]);

  const openDetail = async (account) => {
    setDetailUser(account);
    if (typeof api.identity.adminGetUser !== "function") return;
    setDetailLoading(true);
    try {
      const fresh = await api.identity.adminGetUser(account.id);
      setDetailUser(fresh);
    } catch {
      // Keep row data if detail refresh fails.
    } finally {
      setDetailLoading(false);
    }
  };

  const openStatusConfirm = (account) => {
    setStatusTarget(account);
    setStatusError("");
  };

  const confirmStatusChange = async () => {
    if (!statusTarget || statusPending) return;
    const isLocked = statusTarget.status === "locked";
    const nextStatus = isLocked ? "ACTIVE" : "LOCKED";
    const actionLabel = nextStatus === "LOCKED" ? "khóa" : "mở khóa";

    setStatusPending(true);
    setStatusError("");
    try {
      const updated = await api.identity.updateUserStatus(statusTarget.id, nextStatus);
      setUsers((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      if (detailUser?.id === updated.id) setDetailUser(updated);
      setStatusTarget(null);
      showToast(`Đã ${actionLabel} tài khoản ${updated.email}.`);
      await loadUsers();
    } catch (err) {
      setStatusError(getErrorMessage(err, `Không thể ${actionLabel} tài khoản.`));
    } finally {
      setStatusPending(false);
    }
  };

  const openRoleEditor = (account) => {
    setRoleTarget(account);
    setNextRole(account.role || "customer");
    setRoleError("");
    setRoleConfirmOpen(false);
  };

  const confirmRoleChange = async () => {
    if (!roleTarget || rolePending) return;
    setRolePending(true);
    setRoleError("");
    try {
      const updated = await api.identity.updateUserRole(roleTarget.id, nextRole);
      setUsers((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      if (detailUser?.id === updated.id) setDetailUser(updated);
      setRoleConfirmOpen(false);
      setRoleTarget(null);
      showToast(
        `Đã chuyển vai trò ${updated.email} sang ${getRoleMeta(updated.role)?.label || updated.role}.`,
      );
      await loadUsers();
    } catch (err) {
      setRoleError(getErrorMessage(err, "Không thể thay đổi vai trò."));
    } finally {
      setRolePending(false);
    }
  };

  const columns = [
    {
      key: "user",
      label: "Người dùng",
      render: (account) => (
        <div className="user-cell">
          <Avatar
            src={account.avatarUrl}
            name={account.fullName}
            email={account.email}
            size="sm"
          />
          <div className="user-cell__copy">
            <strong>{account.fullName || "Chưa có họ tên"}</strong>
            <small>{account.email}</small>
            {account.phone && <small>{account.phone}</small>}
          </div>
        </div>
      ),
    },
    {
      key: "role",
      label: "Vai trò",
      render: (account) => <RoleBadge role={account.role} />,
    },
    {
      key: "status",
      label: "Trạng thái",
      render: (account) => (
        <StatusBadge
          status={account.status === "locked" ? "locked" : "active"}
          label={account.status === "locked" ? "LOCKED" : "ACTIVE"}
        />
      ),
    },
    {
      key: "createdAt",
      label: isEn ? t("admin:users.colJoined") : "Tạo lúc",
      render: (account) => (
        <span style={{ fontSize: "0.8rem", color: "var(--cs-text-secondary)", whiteSpace: "nowrap" }}>
          {formatLocalizedDateTime(account.createdAt, i18n.language)}
        </span>
      ),
    },
    {
      key: "actions",
      label: isEn ? t("admin:users.colActions") : "Thao tác",
      align: "right",
      render: (account) => {
        const isCurrentUser = account.id === currentUser?.id;
        const isLocked = account.status === "locked";
        const lockButton = (
          <Button
            size="sm"
            variant={isLocked ? "outline" : "danger"}
            disabled={isCurrentUser}
            onClick={(event) => {
              event.stopPropagation();
              openStatusConfirm(account);
            }}
            leftIcon={isLocked ? <ShieldCheck size={14} /> : <LockKeyhole size={14} />}
          >
            {isLocked
              ? (isEn ? t("admin:users.unlockAccount") : "Mở khóa")
              : (isEn ? t("admin:users.lockAccount") : "Khóa")}
          </Button>
        );

        return (
          <div className="row-actions">
            <Button
              size="sm"
              variant="ghost"
              onClick={(event) => {
                event.stopPropagation();
                openDetail(account);
              }}
              leftIcon={<Eye size={14} />}
            >
              {isEn ? t("admin:users.viewDetail") : "Chi tiết"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={(event) => {
                event.stopPropagation();
                openRoleEditor(account);
              }}
              leftIcon={<UserCog size={14} />}
            >
              {isEn ? t("admin:users.changeRole") : "Đổi quyền"}
            </Button>
            {isCurrentUser ? (
              <Tooltip content={isEn ? "Cannot lock your own active admin account" : "Không thể tự khóa tài khoản đang đăng nhập"}>
                <span>{lockButton}</span>
              </Tooltip>
            ) : (
              lockButton
            )}
          </div>
        );
      },
    },
  ];

  const isTargetLocked = statusTarget?.status === "locked";

  return (
    <div className="admin-page platform-stack">
      <PageHeader
        eyebrow={isEn ? t("admin:users.eyebrow") : "Identity Access Control"}
        title={isEn ? t("admin:users.title") : "Quản lý tài khoản"}
        description={
          isEn
            ? t("admin:users.subtitle")
            : "Tra cứu người dùng, xem chi tiết, cập nhật vai trò RBAC và khóa/mở khóa trạng thái truy cập."
        }
        actions={(
          <Button
            variant="outline"
            size="sm"
            onClick={loadUsers}
            leftIcon={<RefreshCcw size={15} aria-hidden="true" />}
          >
            {t("common:app.refresh")}
          </Button>
        )}
      />

      <div className="filter-bar">
        <div className="filter-bar__search">
          <SearchInput
            aria-label={t("admin:users.searchPlaceholder")}
            placeholder={isEn ? t("admin:users.searchPlaceholder") : "Tìm theo họ tên hoặc email…"}
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            onClear={() => setSearchDraft("")}
          />
        </div>
        <div className="filter-bar__control">
          <Select
            aria-label="Lọc theo vai trò"
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value);
              setPage(1);
            }}
            options={ROLE_FILTER_OPTIONS}
          />
        </div>
        <div className="filter-bar__control">
          <Select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            options={STATUS_FILTER_OPTIONS}
          />
        </div>
        <div className="filter-bar__control">
          <Select
            aria-label="Sắp xếp tài khoản"
            value={sort}
            onChange={(event) => {
              setSort(event.target.value);
              setPage(1);
            }}
            options={SORT_OPTIONS}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={users}
        loading={status === "loading"}
        error={status === "error" ? error : ""}
        onRetry={loadUsers}
        onRowClick={openDetail}
        caption="Danh sách tài khoản hệ thống CloudStay"
        emptyTitle="Không tìm thấy tài khoản phù hợp"
        emptyMessage="Thử xóa bớt bộ lọc hoặc thay đổi từ khóa tìm kiếm."
      />

      <Pagination
        page={page}
        limit={PAGE_SIZE}
        total={meta?.total ?? null}
        itemCount={users.length}
        onPageChange={setPage}
        ariaLabel="Phân trang tài khoản"
      />

      {/* User Detail Drawer */}
      <Drawer
        open={Boolean(detailUser)}
        onClose={() => setDetailUser(null)}
        eyebrow="Hồ sơ tài khoản"
        title={detailUser?.fullName || detailUser?.email || "Chi tiết tài khoản"}
        subtitle={detailLoading ? "Đang đồng bộ từ máy chủ…" : detailUser?.email}
        footer={detailUser && (
          <>
            <Button
              variant="outline"
              onClick={() => openRoleEditor(detailUser)}
              leftIcon={<UserCog size={15} />}
            >
              Đổi vai trò
            </Button>
            {detailUser.id !== currentUser?.id && (
              <Button
                variant={detailUser.status === "locked" ? "primary" : "danger"}
                onClick={() => openStatusConfirm(detailUser)}
                leftIcon={detailUser.status === "locked" ? <ShieldCheck size={15} /> : <LockKeyhole size={15} />}
              >
                {detailUser.status === "locked" ? "Mở khóa tài khoản" : "Khóa tài khoản"}
              </Button>
            )}
          </>
        )}
      >
        {detailUser && (
          <div className="platform-stack">
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Avatar
                src={detailUser.avatarUrl}
                name={detailUser.fullName}
                email={detailUser.email}
                size="lg"
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <RoleBadge role={detailUser.role} showApiCode />
                <StatusBadge
                  status={detailUser.status === "locked" ? "locked" : "active"}
                  label={detailUser.status === "locked" ? "LOCKED" : "ACTIVE"}
                />
              </div>
            </div>

            <dl className="detail-dl">
              <div className="detail-dl__row">
                <dt>ID người dùng</dt>
                <dd><code>{detailUser.id}</code></dd>
              </div>
              <div className="detail-dl__row">
                <dt>Email</dt>
                <dd>{detailUser.email}</dd>
              </div>
              <div className="detail-dl__row">
                <dt>Số điện thoại</dt>
                <dd>{detailUser.phone || "Chưa cập nhật"}</dd>
              </div>
              <div className="detail-dl__row">
                <dt>Ngôn ngữ ưu tiên</dt>
                <dd>{detailUser.preferredLanguage === "en" ? "English (en)" : "Tiếng Việt (vi)"}</dd>
              </div>
              <div className="detail-dl__row">
                <dt>Thời gian tạo</dt>
                <dd>{formatDate(detailUser.createdAt)}</dd>
              </div>
              <div className="detail-dl__row">
                <dt>Cập nhật gần nhất</dt>
                <dd>{formatDate(detailUser.updatedAt)}</dd>
              </div>
            </dl>
          </div>
        )}
      </Drawer>

      {/* Lock / Unlock Confirmation */}
      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => !statusPending && setStatusTarget(null)}
        onConfirm={confirmStatusChange}
        tone={isTargetLocked ? "primary" : "danger"}
        title={isTargetLocked ? "Mở khóa tài khoản?" : "Khóa tài khoản người dùng?"}
        description={
          isTargetLocked
            ? "Tài khoản sẽ có thể đăng nhập lại và sử dụng quyền được cấp."
            : "Tài khoản bị khóa sẽ không thể đăng nhập và phiên Identity Service hiện tại bị thu hồi."
        }
        confirmLabel={isTargetLocked ? "Xác nhận mở khóa" : "Xác nhận khóa"}
        loading={statusPending}
        error={statusError}
        details={statusTarget && (
          <div style={{ display: "grid", gap: 4 }}>
            <strong>{statusTarget.fullName} ({statusTarget.email})</strong>
            <span>
              Trạng thái: <code>{statusTarget.status?.toUpperCase()}</code> →{" "}
              <code>{isTargetLocked ? "ACTIVE" : "LOCKED"}</code>
            </span>
          </div>
        )}
      />

      {/* Role Selection Modal */}
      <Modal
        open={Boolean(roleTarget) && !roleConfirmOpen}
        onClose={() => !rolePending && setRoleTarget(null)}
        size="sm"
        eyebrow="Phân quyền tài khoản"
        title="Thay đổi vai trò"
        subtitle={roleTarget ? `${roleTarget.fullName} (${roleTarget.email})` : ""}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setRoleTarget(null)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={!roleTarget || nextRole === roleTarget.role}
              onClick={() => {
                setRoleError("");
                setRoleConfirmOpen(true);
              }}
            >
              Tiếp tục xác nhận
            </Button>
          </>
        )}
      >
        {roleTarget && (
          <div className="platform-stack">
            <FormField
              label="Chọn vai trò mới"
              htmlFor="user-next-role"
              hint="Thay đổi vai trò sẽ tự động tăng session_version trên Identity Service."
            >
              <Select
                id="user-next-role"
                value={nextRole}
                onChange={(event) => setNextRole(event.target.value)}
                options={ACCOUNT_ROLES.map((roleKey) => ({
                  value: roleKey,
                  label: `${getRoleMeta(roleKey).label} (${getRoleMeta(roleKey).apiValue})`,
                }))}
              />
            </FormField>
            {roleTarget.id === currentUser?.id && nextRole !== "admin" && (
              <div className="inline-notice inline-notice--warning">
                Backend chặn tự hạ quyền quản trị viên đang đăng nhập (`SELF_ROLE_CHANGE_FORBIDDEN`).
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Role Update Confirmation */}
      <ConfirmDialog
        open={Boolean(roleTarget) && roleConfirmOpen}
        onClose={() => !rolePending && setRoleConfirmOpen(false)}
        onConfirm={confirmRoleChange}
        tone="accent"
        title="Xác nhận thay đổi vai trò?"
        description="Quyền truy cập của người dùng sẽ thay đổi theo ma trận phân quyền RBAC."
        confirmLabel="Xác nhận đổi quyền"
        loading={rolePending}
        error={roleError}
        details={roleTarget && (
          <div style={{ display: "grid", gap: 4 }}>
            <strong>{roleTarget.fullName} ({roleTarget.email})</strong>
            <span>
              Vai trò: <code>{getRoleMeta(roleTarget.role)?.apiValue}</code> →{" "}
              <code>{getRoleMeta(nextRole)?.apiValue}</code>
            </span>
          </div>
        )}
      />
    </div>
  );
}
