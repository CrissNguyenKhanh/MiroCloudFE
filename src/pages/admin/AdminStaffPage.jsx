import { useCallback, useEffect, useState } from "react";
import {
  Edit3,
  Plus,
  RefreshCcw,
  ShieldAlert,
} from "lucide-react";
import { api } from "../../api";
import { getErrorMessage } from "../../api/errors";
import { useToast } from "../../contexts/ToastContext";
import { getRoleMeta, STAFF_ROLES } from "../../shared/auth/rbac";
import { useTranslation } from "react-i18next";
import {
  Avatar,
  Button,
  Card,
  CardBody,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Pagination,
  PasswordInput,
  RoleBadge,
  SearchInput,
  Select,
  SkeletonTable,
  StatusBadge,
} from "../../shared/ui";

const PAGE_SIZE = 20;

const STAFF_ROLE_OPTIONS = STAFF_ROLES.map((roleKey) => ({
  value: roleKey,
  label: `${getRoleMeta(roleKey).label} (${getRoleMeta(roleKey).apiValue})`,
}));

const emptyCreateForm = {
  fullName: "",
  email: "",
  role: "receptionist",
  password: "",
  phone: "",
  preferredLanguage: "vi",
};

export default function AdminStaffPage() {
  const { t, i18n } = useTranslation(["admin", "common"]);
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  const [staffList, setStaffList] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [viewMode, setViewMode] = useState("table");

  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchDraft, setSearchDraft] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [createErrors, setCreateErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [createSubmitError, setCreateSubmitError] = useState("");

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    phone: "",
    preferredLanguage: "vi",
    role: "receptionist",
    status: "ACTIVE",
  });
  const [editErrors, setEditErrors] = useState({});
  const [editing, setEditing] = useState(false);
  const [editSubmitError, setEditSubmitError] = useState("");

  const { showToast } = useToast();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchDraft.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);

  const loadStaff = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      if (roleFilter !== "all") {
        const result = await api.identity.adminListUsers({
          ...(searchQuery ? { q: searchQuery } : {}),
          role: roleFilter,
          ...(statusFilter !== "all" ? { status: statusFilter } : {}),
          page,
          limit: PAGE_SIZE,
        });
        setStaffList(result.data ?? []);
        setMeta(result.meta ?? null);
      } else {
        // Backend `/admin/users` accepts single `role` filter; load page slice and filter to the 4 staff roles.
        const result = await api.identity.adminListUsers({
          ...(searchQuery ? { q: searchQuery } : {}),
          ...(statusFilter !== "all" ? { status: statusFilter } : {}),
          page,
          limit: 100,
        });
        const onlyStaff = (result.data ?? []).filter((account) =>
          STAFF_ROLES.includes(account.role),
        );
        setStaffList(onlyStaff);
        setMeta({ page: 1, limit: 100, total: onlyStaff.length });
      }
      setStatus("success");
    } catch (loadError) {
      setError(getErrorMessage(loadError));
      setStatus("error");
    }
  }, [page, roleFilter, searchQuery, statusFilter]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const openCreateModal = () => {
    setCreateForm(emptyCreateForm);
    setCreateErrors({});
    setCreateSubmitError("");
    setCreateOpen(true);
  };

  const submitCreate = async (event) => {
    event.preventDefault();
    if (creating) return;

    const nextErrors = {};
    if (createForm.fullName.trim().length < 2 || createForm.fullName.trim().length > 100) {
      nextErrors.fullName = "Họ tên phải từ 2 đến 100 ký tự.";
    }
    if (!/^\S+@\S+\.\S+$/.test(createForm.email.trim())) {
      nextErrors.email = "Email không hợp lệ.";
    }
    if (createForm.password.length < 8 || createForm.password.length > 72) {
      nextErrors.password = "Mật khẩu ban đầu phải từ 8 đến 72 ký tự.";
    }
    if (!STAFF_ROLES.includes(createForm.role)) {
      nextErrors.role = "Chỉ được tạo 4 vai trò nhân viên khách sạn.";
    }
    if (createForm.phone.trim() && !/^[0-9+\-\s()]{8,20}$/.test(createForm.phone.trim())) {
      nextErrors.phone = "Số điện thoại phải gồm 8–20 ký tự.";
    }
    setCreateErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setCreating(true);
    setCreateSubmitError("");
    try {
      const created = await api.identity.createStaff({
        fullName: createForm.fullName.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        role: createForm.role,
        ...(createForm.phone.trim() ? { phone: createForm.phone.trim() } : {}),
        preferredLanguage: createForm.preferredLanguage,
      });
      setCreateOpen(false);
      setCreateForm(emptyCreateForm);
      showToast(`Đã tạo tài khoản nhân viên ${created.email}.`);
      await loadStaff();
    } catch (err) {
      setCreateSubmitError(getErrorMessage(err, "Không thể tạo tài khoản nhân viên."));
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (staff) => {
    setEditTarget(staff);
    setEditForm({
      fullName: staff.fullName ?? "",
      phone: staff.phone ?? "",
      preferredLanguage: staff.preferredLanguage ?? "vi",
      role: STAFF_ROLES.includes(staff.role) ? staff.role : "receptionist",
      status: staff.status === "locked" ? "LOCKED" : "ACTIVE",
    });
    setEditErrors({});
    setEditSubmitError("");
  };

  const submitEdit = async (event) => {
    event.preventDefault();
    if (!editTarget || editing) return;

    const nextErrors = {};
    if (editForm.fullName.trim().length < 2 || editForm.fullName.trim().length > 100) {
      nextErrors.fullName = "Họ tên phải từ 2 đến 100 ký tự.";
    }
    if (editForm.phone.trim() && !/^[0-9+\-\s()]{8,20}$/.test(editForm.phone.trim())) {
      nextErrors.phone = "Số điện thoại phải gồm 8–20 ký tự.";
    }
    if (!STAFF_ROLES.includes(editForm.role)) {
      nextErrors.role = "Vai trò nhân viên không hợp lệ.";
    }
    setEditErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setEditing(true);
    setEditSubmitError("");
    try {
      const updated = await api.identity.updateStaff(editTarget.id, {
        fullName: editForm.fullName.trim(),
        phone: editForm.phone.trim() || null,
        preferredLanguage: editForm.preferredLanguage,
        role: editForm.role,
        status: editForm.status,
      });
      setEditTarget(null);
      showToast(`Đã cập nhật nhân viên ${updated.email}.`);
      await loadStaff();
    } catch (err) {
      setEditSubmitError(getErrorMessage(err, "Không thể cập nhật thông tin nhân viên."));
    } finally {
      setEditing(false);
    }
  };

  const columns = [
    {
      key: "staff",
      label: "Nhân viên",
      render: (staff) => (
        <div className="user-cell">
          <Avatar src={staff.avatarUrl} name={staff.fullName} email={staff.email} size="sm" />
          <div className="user-cell__copy">
            <strong>{staff.fullName}</strong>
            <small>{staff.email}</small>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      label: "Bộ phận / Vai trò",
      render: (staff) => <RoleBadge role={staff.role} />,
    },
    {
      key: "phone",
      label: "Liên hệ",
      render: (staff) => staff.phone || "Chưa cập nhật",
    },
    {
      key: "status",
      label: "Trạng thái",
      render: (staff) => (
        <StatusBadge
          status={staff.status === "locked" ? "locked" : "active"}
          label={staff.status === "locked" ? "LOCKED" : "ACTIVE"}
        />
      ),
    },
    {
      key: "actions",
      label: "Thao tác",
      align: "right",
      render: (staff) => (
        <div className="row-actions">
          <Button
            size="sm"
            variant="outline"
            onClick={() => openEditModal(staff)}
            leftIcon={<Edit3 size={14} />}
          >
            Chỉnh sửa
          </Button>
        </div>
      ),
    },
  ];

  const isLockingOrChangingRole =
    editTarget &&
    (editForm.status !== (editTarget.status === "locked" ? "LOCKED" : "ACTIVE") ||
      editForm.role !== editTarget.role);

  return (
    <div className="admin-page platform-stack">
      <PageHeader
        eyebrow={isEn ? t("admin:staff.eyebrow") : "Staff Directory"}
        title={isEn ? t("admin:staff.title") : "Quản lý nhân sự khách sạn"}
        description={
          isEn
            ? t("admin:staff.subtitle")
            : "Tạo mới và quản lý tài khoản nhân viên thuộc 4 vai trò vận hành: Manager, Receptionist, Housekeeping, Support."
        }
        actions={(
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setViewMode((m) => (m === "table" ? "cards" : "table"))}
            >
              {viewMode === "table"
                ? (isEn ? "Card view" : "Xem dạng thẻ")
                : (isEn ? "Table view" : "Xem dạng bảng")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={loadStaff}
              leftIcon={<RefreshCcw size={15} aria-hidden="true" />}
            >
              {t("common:app.refresh")}
            </Button>
            <Button
              variant="accent"
              size="sm"
              onClick={openCreateModal}
              leftIcon={<Plus size={16} aria-hidden="true" />}
            >
              {isEn ? t("admin:staff.createBtn") : "Tạo nhân viên"}
            </Button>
          </>
        )}
      />

      <div className="filter-bar">
        <div className="filter-bar__search">
          <SearchInput
            aria-label="Tìm nhân viên theo tên hoặc email"
            placeholder="Tìm nhân viên theo tên hoặc email…"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            onClear={() => setSearchDraft("")}
          />
        </div>
        <div className="filter-bar__control">
          <Select
            aria-label="Lọc theo vai trò nhân sự"
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value);
              setPage(1);
            }}
            options={[{ value: "all", label: "Mọi vai trò nhân sự" }, ...STAFF_ROLE_OPTIONS]}
          />
        </div>
        <div className="filter-bar__control">
          <Select
            aria-label="Lọc trạng thái nhân viên"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            options={[
              { value: "all", label: "Mọi trạng thái" },
              { value: "ACTIVE", label: "ACTIVE" },
              { value: "LOCKED", label: "LOCKED" },
            ]}
          />
        </div>
      </div>

      {viewMode === "table" ? (
        <DataTable
          columns={columns}
          rows={staffList}
          loading={status === "loading"}
          error={status === "error" ? error : ""}
          onRetry={loadStaff}
          caption="Danh sách nhân viên khách sạn"
          emptyTitle="Chưa có nhân viên nào"
          emptyMessage="Tạo tài khoản nhân viên mới cho bộ phận Lễ tân, Buồng phòng, Hỗ trợ hoặc Quản lý."
          emptyAction={
            <Button variant="accent" onClick={openCreateModal} leftIcon={<Plus size={16} />}>
              Tạo nhân viên đầu tiên
            </Button>
          }
        />
      ) : (
        <>
          {status === "loading" && <SkeletonTable columns={3} rows={4} />}
          {status === "error" && <ErrorState message={error} onRetry={loadStaff} />}
          {status === "success" && staffList.length === 0 && (
            <EmptyState
              title="Chưa có nhân viên phù hợp"
              message="Thử thay đổi bộ lọc hoặc tạo nhân viên mới."
            />
          )}
          {status === "success" && staffList.length > 0 && (
            <div className="platform-grid-3">
              {staffList.map((staff) => (
                <Card key={staff.id}>
                  <CardBody>
                    <div className="platform-stack" style={{ gap: 14 }}>
                      <div className="user-cell">
                        <Avatar src={staff.avatarUrl} name={staff.fullName} email={staff.email} size="md" />
                        <div className="user-cell__copy">
                          <strong>{staff.fullName}</strong>
                          <small>{staff.email}</small>
                        </div>
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        <RoleBadge role={staff.role} />
                        <StatusBadge
                          status={staff.status === "locked" ? "locked" : "active"}
                          label={staff.status === "locked" ? "LOCKED" : "ACTIVE"}
                        />
                      </div>
                      <div style={{ fontSize: "0.82rem", color: "var(--cs-text-secondary)" }}>
                        SĐT: <strong>{staff.phone || "Chưa cập nhật"}</strong>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        fullWidth
                        onClick={() => openEditModal(staff)}
                        leftIcon={<Edit3 size={14} />}
                      >
                        Cập nhật thông tin
                      </Button>
                    </div>
                  </CardBody>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {roleFilter !== "all" && (
        <Pagination
          page={page}
          limit={PAGE_SIZE}
          total={meta?.total ?? null}
          itemCount={staffList.length}
          onPageChange={setPage}
          ariaLabel="Phân trang nhân sự"
        />
      )}

      {/* Create Staff Modal */}
      <Modal
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        eyebrow="Staff Onboarding"
        title="Tạo tài khoản nhân viên"
        subtitle="Không cấp vai trò ADMIN qua API nhân sự; tài khoản ADMIN quản lý tại mục Tài khoản."
        closeDisabled={creating}
      >
        <form className="stack-form" onSubmit={submitCreate} noValidate>
          <div className="form-grid form-grid--two">
            <FormField label="Họ và tên" htmlFor="staff-create-name" error={createErrors.fullName} required>
              <Input
                id="staff-create-name"
                value={createForm.fullName}
                onChange={(e) => setCreateForm((c) => ({ ...c, fullName: e.target.value }))}
                invalid={Boolean(createErrors.fullName)}
                placeholder="Trần Minh Nam"
              />
            </FormField>

            <FormField label="Email công việc" htmlFor="staff-create-email" error={createErrors.email} required>
              <Input
                id="staff-create-email"
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm((c) => ({ ...c, email: e.target.value }))}
                invalid={Boolean(createErrors.email)}
                placeholder="staff@cloudstay.vn"
              />
            </FormField>
          </div>

          <div className="form-grid form-grid--two">
            <FormField label="Vai trò nhân viên" htmlFor="staff-create-role" error={createErrors.role} required>
              <Select
                id="staff-create-role"
                value={createForm.role}
                onChange={(e) => setCreateForm((c) => ({ ...c, role: e.target.value }))}
                options={STAFF_ROLE_OPTIONS}
              />
            </FormField>

            <FormField label="Số điện thoại" htmlFor="staff-create-phone" error={createErrors.phone} optionalLabel="(tùy chọn)">
              <Input
                id="staff-create-phone"
                type="tel"
                value={createForm.phone}
                onChange={(e) => setCreateForm((c) => ({ ...c, phone: e.target.value }))}
                invalid={Boolean(createErrors.phone)}
                placeholder="+84 90 123 4567"
              />
            </FormField>
          </div>

          <div className="form-grid form-grid--two">
            <FormField
              label="Mật khẩu ban đầu"
              htmlFor="staff-create-password"
              error={createErrors.password}
              hint="8–72 ký tự. Mật khẩu chỉ gửi một lần khi tạo và không lưu ở trình duyệt."
              required
            >
              <PasswordInput
                id="staff-create-password"
                autoComplete="new-password"
                value={createForm.password}
                onChange={(e) => setCreateForm((c) => ({ ...c, password: e.target.value }))}
                invalid={Boolean(createErrors.password)}
                placeholder="Nhập mật khẩu ban đầu"
              />
            </FormField>

            <FormField label="Ngôn ngữ ưu tiên" htmlFor="staff-create-lang">
              <Select
                id="staff-create-lang"
                value={createForm.preferredLanguage}
                onChange={(e) => setCreateForm((c) => ({ ...c, preferredLanguage: e.target.value }))}
                options={[
                  { value: "vi", label: "Tiếng Việt (vi)" },
                  { value: "en", label: "English (en)" },
                ]}
              />
            </FormField>
          </div>

          {createSubmitError && (
            <div className="form-alert form-alert--error" role="alert">
              {createSubmitError}
            </div>
          )}

          <div className="ui-modal__footer">
            <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={creating}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={creating} disabled={creating}>
              {creating ? "Đang tạo…" : "Tạo nhân viên"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Staff Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => !editing && setEditTarget(null)}
        eyebrow="Cập nhật nhân sự"
        title={editTarget ? `Chỉnh sửa · ${editTarget.fullName}` : "Chỉnh sửa nhân viên"}
        subtitle={editTarget?.email}
        closeDisabled={editing}
      >
        <form className="stack-form" onSubmit={submitEdit} noValidate>
          <div className="form-grid form-grid--two">
            <FormField label="Họ và tên" htmlFor="staff-edit-name" error={editErrors.fullName} required>
              <Input
                id="staff-edit-name"
                value={editForm.fullName}
                onChange={(e) => setEditForm((c) => ({ ...c, fullName: e.target.value }))}
                invalid={Boolean(editErrors.fullName)}
              />
            </FormField>

            <FormField label="Số điện thoại" htmlFor="staff-edit-phone" error={editErrors.phone}>
              <Input
                id="staff-edit-phone"
                type="tel"
                value={editForm.phone}
                onChange={(e) => setEditForm((c) => ({ ...c, phone: e.target.value }))}
                invalid={Boolean(editErrors.phone)}
              />
            </FormField>
          </div>

          <div className="form-grid form-grid--two">
            <FormField label="Vai trò" htmlFor="staff-edit-role" error={editErrors.role}>
              <Select
                id="staff-edit-role"
                value={editForm.role}
                onChange={(e) => setEditForm((c) => ({ ...c, role: e.target.value }))}
                options={STAFF_ROLE_OPTIONS}
              />
            </FormField>

            <FormField label="Trạng thái" htmlFor="staff-edit-status">
              <Select
                id="staff-edit-status"
                value={editForm.status}
                onChange={(e) => setEditForm((c) => ({ ...c, status: e.target.value }))}
                options={[
                  { value: "ACTIVE", label: "Hoạt động (ACTIVE)" },
                  { value: "LOCKED", label: "Đã khóa (LOCKED)" },
                ]}
              />
            </FormField>
          </div>

          <FormField label="Ngôn ngữ ưu tiên" htmlFor="staff-edit-lang">
            <Select
              id="staff-edit-lang"
              value={editForm.preferredLanguage}
              onChange={(e) => setEditForm((c) => ({ ...c, preferredLanguage: e.target.value }))}
              options={[
                { value: "vi", label: "Tiếng Việt (vi)" },
                { value: "en", label: "English (en)" },
              ]}
            />
          </FormField>

          {isLockingOrChangingRole && (
            <div className="inline-notice inline-notice--warning" role="status">
              <ShieldAlert size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: 6 }} />
              Thay đổi vai trò hoặc khóa tài khoản sẽ làm tăng <code>session_version</code> và yêu cầu nhân viên đăng nhập lại.
            </div>
          )}

          {editSubmitError && (
            <div className="form-alert form-alert--error" role="alert">
              {editSubmitError}
            </div>
          )}

          <div className="ui-modal__footer">
            <Button variant="ghost" onClick={() => setEditTarget(null)} disabled={editing}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={editing} disabled={editing}>
              {editing ? "Đang lưu…" : "Lưu thay đổi"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
