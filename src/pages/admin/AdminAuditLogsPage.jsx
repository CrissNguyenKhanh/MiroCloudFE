import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, Eye, RefreshCcw, RotateCcw } from "lucide-react";
import { api } from "../../api";
import { getErrorMessage } from "../../api/errors";
import { useToast } from "../../contexts/ToastContext";
import { formatDateTime as formatLocalizedDateTime } from "../../i18n/format";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Button,
  DataTable,
  Drawer,
  FormField,
  Input,
  PageHeader,
  Pagination,
  RoleBadge,
  Select,
} from "../../shared/ui";

const PAGE_SIZE = 20;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ACTION_OPTIONS = [
  { value: "all", label: "Mọi hành động" },
  { value: "USER_LOCKED", label: "USER_LOCKED" },
  { value: "USER_UNLOCKED", label: "USER_UNLOCKED" },
  { value: "USER_ROLE_CHANGED", label: "USER_ROLE_CHANGED" },
  { value: "USER_PASSWORD_CHANGED", label: "USER_PASSWORD_CHANGED" },
  { value: "PASSWORD_RESET_REQUESTED", label: "PASSWORD_RESET_REQUESTED" },
  { value: "PASSWORD_RESET_COMPLETED", label: "PASSWORD_RESET_COMPLETED" },
  { value: "USER_AVATAR_UPDATED", label: "USER_AVATAR_UPDATED" },
  { value: "USER_AVATAR_REMOVED", label: "USER_AVATAR_REMOVED" },
  { value: "STAFF_CREATED", label: "STAFF_CREATED" },
  { value: "STAFF_UPDATED", label: "STAFF_UPDATED" },
  { value: "SETTING_UPDATED", label: "SETTING_UPDATED" },
  { value: "SUPPORT_TICKET_CREATED", label: "SUPPORT_TICKET_CREATED" },
  { value: "SUPPORT_TICKET_CLAIMED", label: "SUPPORT_TICKET_CLAIMED" },
  { value: "SUPPORT_TICKET_STATUS_UPDATED", label: "SUPPORT_TICKET_STATUS_UPDATED" },
  { value: "FAQ_CREATED", label: "FAQ_CREATED" },
  { value: "FAQ_UPDATED", label: "FAQ_UPDATED" },
  { value: "FAQ_DELETED", label: "FAQ_DELETED" },
  { value: "CONTENT_CREATED", label: "CONTENT_CREATED" },
  { value: "CONTENT_UPDATED", label: "CONTENT_UPDATED" },
];

const TARGET_TYPE_OPTIONS = [
  { value: "all", label: "Mọi đối tượng" },
  { value: "user", label: "Tài khoản (user)" },
  { value: "system_settings", label: "Cấu hình (system_settings)" },
  { value: "support_ticket", label: "Yêu cầu hỗ trợ (support_ticket)" },
  { value: "faq", label: "Câu hỏi FAQ (faq)" },
  { value: "website_content", label: "Nội dung website (website_content)" },
];

const SENSITIVE_KEY_PATTERN = /password|secret|token|jwt|hash|credential/i;

function sanitizeDisplayMetadata(obj) {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeDisplayMetadata);
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => [
      key,
      SENSITIVE_KEY_PATTERN.test(key) ? "[REDACTED]" : sanitizeDisplayMetadata(value),
    ]),
  );
}

function formatDateTime(value) {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "short",
      timeStyle: "medium",
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(new Date(value));
  } catch {
    return "—";
  }
}

export default function AdminAuditLogsPage() {
  const { t, i18n } = useTranslation(["admin", "common"]);
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  const [draft, setDraft] = useState({
    action: "all",
    actorId: "",
    targetType: "all",
    targetId: "",
    fromDate: "",
    toDate: "",
  });
  const [filters, setFilters] = useState(draft);
  const [actorIdError, setActorIdError] = useState("");
  const [selectedLog, setSelectedLog] = useState(null);
  const [copiedId, setCopiedId] = useState("");

  const requestRef = useRef(0);
  const abortRef = useRef(null);
  const { showToast } = useToast();

  const loadLogs = useCallback(async () => {
    const requestId = ++requestRef.current;
    abortRef.current?.abort();
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    abortRef.current = controller;

    setStatus("loading");
    setError("");
    try {
      const query = {
        ...(filters.action !== "all" ? { action: filters.action } : {}),
        ...(filters.actorId ? { actorId: filters.actorId } : {}),
        ...(filters.targetType !== "all" ? { targetType: filters.targetType } : {}),
        ...(filters.targetId ? { targetId: filters.targetId } : {}),
        ...(filters.fromDate ? { from: `${filters.fromDate}T00:00:00+07:00` } : {}),
        ...(filters.toDate ? { to: `${filters.toDate}T23:59:59+07:00` } : {}),
        page,
        limit: PAGE_SIZE,
      };
      const result = await api.identity.listAuditLogs(
        query,
        controller ? { signal: controller.signal } : undefined,
      );
      if (requestId !== requestRef.current) return;
      setLogs(result.data ?? []);
      setMeta(result.meta ?? null);
      setStatus("success");
    } catch (loadError) {
      if (requestId !== requestRef.current || loadError?.code === "ABORTED") return;
      setError(getErrorMessage(loadError));
      setStatus("error");
    }
  }, [filters, page]);

  useEffect(() => {
    loadLogs();
    return () => {
      requestRef.current += 1;
      abortRef.current?.abort();
    };
  }, [loadLogs]);

  const applyFilters = (event) => {
    event.preventDefault();
    const trimmedActor = draft.actorId.trim();
    if (trimmedActor && !UUID_REGEX.test(trimmedActor)) {
      setActorIdError("Actor ID phải đúng định dạng UUID.");
      return;
    }
    setActorIdError("");
    setFilters({
      ...draft,
      actorId: trimmedActor,
      targetId: draft.targetId.trim(),
    });
    setPage(1);
  };

  const resetFilters = () => {
    const empty = {
      action: "all",
      actorId: "",
      targetType: "all",
      targetId: "",
      fromDate: "",
      toDate: "",
    };
    setDraft(empty);
    setFilters(empty);
    setActorIdError("");
    setPage(1);
  };

  const copyRequestId = async (requestId) => {
    if (!requestId) return;
    try {
      await navigator.clipboard?.writeText(requestId);
      setCopiedId(requestId);
      showToast("Đã sao chép Request ID.");
      window.setTimeout(() => setCopiedId(""), 2000);
    } catch {
      showToast("Không thể sao chép trên trình duyệt này.", "error");
    }
  };

  const columns = [
    {
      key: "createdAt",
      label: "Thời gian",
      render: (log) => (
        <span style={{ whiteSpace: "nowrap", fontSize: "0.8rem" }}>
          {formatDateTime(log.createdAt)}
        </span>
      ),
    },
    {
      key: "action",
      label: "Hành động",
      render: (log) => <Badge tone="navy">{log.action}</Badge>,
    },
    {
      key: "actor",
      label: "Người thực hiện",
      render: (log) => (
        <div className="user-cell__copy">
          <strong>{log.actorName || log.actorEmail || "Hệ thống"}</strong>
          {log.actorEmail && <small>{log.actorEmail}</small>}
          {log.actorRole && <div style={{ marginTop: 4 }}><RoleBadge role={log.actorRole} /></div>}
        </div>
      ),
    },
    {
      key: "target",
      label: "Đối tượng",
      render: (log) => (
        <div className="user-cell__copy">
          <strong>{log.targetType}</strong>
          <small>{log.targetId || "—"}</small>
        </div>
      ),
    },
    {
      key: "requestId",
      label: "Request ID",
      render: (log) =>
        log.requestId ? (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <code style={{ fontSize: "0.75rem" }}>{log.requestId.slice(0, 14)}…</code>
            <button
              type="button"
              className="ui-password-toggle"
              aria-label={`Sao chép Request ID ${log.requestId}`}
              onClick={(e) => {
                e.stopPropagation();
                copyRequestId(log.requestId);
              }}
            >
              {copiedId === log.requestId ? <Check size={14} /> : <Copy size={14} />}
            </button>
          </div>
        ) : (
          "—"
        ),
    },
    {
      key: "actions",
      label: "Chi tiết",
      align: "right",
      render: (log) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedLog(log);
          }}
          leftIcon={<Eye size={14} />}
        >
          Metadata
        </Button>
      ),
    },
  ];

  return (
    <div className="admin-page platform-stack">
      <PageHeader
        eyebrow={isEn ? t("admin:auditLogs.eyebrow") : "Security & Audit Trail"}
        title={isEn ? t("admin:auditLogs.title") : "Nhật ký kiểm toán hệ thống"}
        description={
          isEn
            ? t("admin:auditLogs.subtitle")
            : "Theo dõi bất biến các thao tác quản trị nhạy cảm (khóa/mở khóa, đổi quyền, nhân sự, mật khẩu, cài đặt). Dữ liệu nhạy cảm như mật khẩu/token được lọc bỏ ở Backend."
        }
        actions={(
          <Button
            variant="outline"
            size="sm"
            onClick={loadLogs}
            leftIcon={<RefreshCcw size={15} aria-hidden="true" />}
          >
            {t("common:app.refresh")}
          </Button>
        )}
      />

      <form className="filter-bar" onSubmit={applyFilters} noValidate>
        <div className="filter-bar__control">
          <Select
            aria-label="Lọc theo hành động"
            value={draft.action}
            onChange={(e) => setDraft((c) => ({ ...c, action: e.target.value }))}
            options={ACTION_OPTIONS}
          />
        </div>
        <div className="filter-bar__control">
          <Select
            aria-label="Lọc theo loại đối tượng"
            value={draft.targetType}
            onChange={(e) => setDraft((c) => ({ ...c, targetType: e.target.value }))}
            options={TARGET_TYPE_OPTIONS}
          />
        </div>
        <div style={{ flex: "1 1 200px", minWidth: 0 }}>
          <FormField error={actorIdError}>
            <Input
              aria-label="Lọc theo Actor UUID"
              placeholder="Actor UUID (tùy chọn)"
              value={draft.actorId}
              onChange={(e) => {
                setDraft((c) => ({ ...c, actorId: e.target.value }));
                setActorIdError("");
              }}
              invalid={Boolean(actorIdError)}
            />
          </FormField>
        </div>
        <div style={{ flex: "1 1 160px", minWidth: 0 }}>
          <Input
            aria-label="Lọc theo Target ID"
            placeholder="Target ID"
            value={draft.targetId}
            onChange={(e) => setDraft((c) => ({ ...c, targetId: e.target.value }))}
          />
        </div>
        <div className="filter-bar__control filter-bar__control--date">
          <Input
            type="date"
            aria-label="Từ ngày"
            value={draft.fromDate}
            onChange={(e) => setDraft((c) => ({ ...c, fromDate: e.target.value }))}
          />
        </div>
        <div className="filter-bar__control filter-bar__control--date">
          <Input
            type="date"
            aria-label="Đến ngày"
            value={draft.toDate}
            onChange={(e) => setDraft((c) => ({ ...c, toDate: e.target.value }))}
          />
        </div>
        <Button type="submit" variant="primary" size="sm">
          Áp dụng
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={resetFilters}
          leftIcon={<RotateCcw size={14} />}
        >
          Xóa lọc
        </Button>
      </form>

      <DataTable
        columns={columns}
        rows={logs}
        loading={status === "loading"}
        error={status === "error" ? error : ""}
        onRetry={loadLogs}
        onRowClick={setSelectedLog}
        caption="Nhật ký kiểm toán quản trị"
        emptyTitle="Chưa có bản ghi nhật ký phù hợp"
        emptyMessage="Thử nới rộng khoảng ngày hoặc xóa bộ lọc đang áp dụng."
      />

      <Pagination
        page={page}
        limit={PAGE_SIZE}
        total={meta?.total ?? null}
        itemCount={logs.length}
        onPageChange={setPage}
        ariaLabel="Phân trang nhật ký kiểm toán"
      />

      <Drawer
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        eyebrow="Audit Log Detail"
        title={selectedLog?.action || "Chi tiết nhật ký"}
        subtitle={selectedLog ? formatDateTime(selectedLog.createdAt) : ""}
      >
        {selectedLog && (
          <div className="platform-stack">
            <dl className="detail-dl">
              <div className="detail-dl__row">
                <dt>Log ID</dt>
                <dd><code>{selectedLog.id}</code></dd>
              </div>
              <div className="detail-dl__row">
                <dt>Người thực hiện (Actor)</dt>
                <dd>
                  {selectedLog.actorName || "—"} ({selectedLog.actorEmail || "—"})
                  {selectedLog.actorId && (
                    <div><code style={{ fontSize: "0.75rem" }}>{selectedLog.actorId}</code></div>
                  )}
                </dd>
              </div>
              <div className="detail-dl__row">
                <dt>Đối tượng</dt>
                <dd>{selectedLog.targetType} · <code>{selectedLog.targetId || "—"}</code></dd>
              </div>
              <div className="detail-dl__row">
                <dt>Request ID</dt>
                <dd style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <code>{selectedLog.requestId || "—"}</code>
                  {selectedLog.requestId && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyRequestId(selectedLog.requestId)}
                      leftIcon={<Copy size={13} />}
                    >
                      Sao chép
                    </Button>
                  )}
                </dd>
              </div>
            </dl>

            <div>
              <strong style={{ display: "block", marginBottom: 8, fontSize: "0.82rem", color: "var(--cs-navy-900)" }}>
                Safe Metadata (JSON)
              </strong>
              <pre className="code-block">
                {JSON.stringify(sanitizeDisplayMetadata(selectedLog.metadata ?? {}), null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
