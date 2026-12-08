import { useCallback, useEffect, useState } from "react";
import { Eye, HelpCircle, Plus, RefreshCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../../api";
import { getErrorMessage } from "../../../api/errors";
import { useToast } from "../../../contexts/ToastContext";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  FormField,
  Input,
  Modal,
  Pagination,
  SearchInput,
  Select,
  Tabs,
  Textarea,
} from "../../../shared/ui";
import TicketDetailDrawer from "./TicketDetailDrawer";
import {
  formatSupportDateTime,
  TICKET_CATEGORY_META,
  TICKET_CATEGORY_OPTIONS,
  TICKET_PRIORITY_META,
  TICKET_PRIORITY_OPTIONS,
  TICKET_STATUS_META,
  TICKET_STATUS_TABS,
} from "./supportConfig";

const PAGE_SIZE = 10;

const emptyForm = {
  category: "BOOKING",
  priority: "NORMAL",
  bookingCode: "",
  subject: "",
  description: "",
};

export default function CustomerSupportPage() {
  const [tickets, setTickets] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchDraft, setSearchDraft] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const { showToast } = useToast();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchDraft.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);

  const loadTickets = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      const result = await api.support.listMine({
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
        ...(categoryFilter !== "all" ? { category: categoryFilter } : {}),
        ...(searchQuery ? { q: searchQuery } : {}),
        page,
        limit: PAGE_SIZE,
      });
      setTickets(result.data ?? []);
      setMeta(result.meta ?? null);
      setStatus("success");
    } catch (loadError) {
      setError(getErrorMessage(loadError, "Không thể tải danh sách yêu cầu hỗ trợ."));
      setStatus("error");
    }
  }, [categoryFilter, page, searchQuery, statusFilter]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const openCreateModal = () => {
    setForm(emptyForm);
    setFormErrors({});
    setSubmitError("");
    setCreateOpen(true);
  };

  const handleCategoryChange = (value) => {
    setForm((current) => ({
      ...current,
      category: value,
      priority: value === "COMPLAINT" && current.priority === "NORMAL" ? "HIGH" : current.priority,
    }));
  };

  const submitCreate = async (event) => {
    event.preventDefault();
    if (creating) return;

    const nextErrors = {};
    if (form.subject.trim().length < 5 || form.subject.trim().length > 160) {
      nextErrors.subject = "Tiêu đề phải từ 5 đến 160 ký tự.";
    }
    if (form.description.trim().length < 10 || form.description.trim().length > 2000) {
      nextErrors.description = "Mô tả chi tiết phải từ 10 đến 2000 ký tự.";
    }
    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setCreating(true);
    setSubmitError("");
    try {
      const created = await api.support.createTicket({
        category: form.category,
        priority: form.priority,
        bookingCode: form.bookingCode.trim(),
        subject: form.subject.trim(),
        description: form.description.trim(),
      });
      setCreateOpen(false);
      showToast(`Đã gửi yêu cầu hỗ trợ ${created.ticketCode}.`);
      setSelectedTicketId(created.id);
      await loadTickets();
    } catch (err) {
      setSubmitError(getErrorMessage(err, "Không thể tạo yêu cầu hỗ trợ."));
    } finally {
      setCreating(false);
    }
  };

  const columns = [
    {
      key: "ticket",
      label: "Mã & Tiêu đề",
      render: (ticket) => (
        <div className="user-cell__copy">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <code>{ticket.ticketCode}</code>
            <Badge tone={ticket.channel === "LIVE_CHAT" ? "teal" : "neutral"}>
              {ticket.channel === "LIVE_CHAT" ? "Live Chat" : "Ticket"}
            </Badge>
            {ticket.unreadCount > 0 && (
              <Badge tone="danger" dot>
                {ticket.unreadCount} mới
              </Badge>
            )}
            {ticket.bookingCode && <Badge tone="neutral">{ticket.bookingCode}</Badge>}
          </div>
          <strong>{ticket.subject}</strong>
        </div>
      ),
    },
    {
      key: "category",
      label: "Phân loại",
      render: (ticket) => {
        const cat = TICKET_CATEGORY_META[ticket.category] ?? TICKET_CATEGORY_META.OTHER;
        const pri = TICKET_PRIORITY_META[ticket.priority] ?? TICKET_PRIORITY_META.NORMAL;
        return (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <Badge tone={cat.tone}>{cat.label}</Badge>
            <Badge tone={pri.tone}>{pri.label}</Badge>
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Trạng thái",
      render: (ticket) => {
        const st = TICKET_STATUS_META[ticket.status] ?? TICKET_STATUS_META.OPEN;
        return <Badge tone={st.tone} dot>{st.shortLabel}</Badge>;
      },
    },
    {
      key: "updatedAt",
      label: "Cập nhật",
      render: (ticket) => (
        <span style={{ fontSize: "0.8rem", color: "var(--cs-text-secondary)", whiteSpace: "nowrap" }}>
          {formatSupportDateTime(ticket.updatedAt || ticket.createdAt)}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Thao tác",
      align: "right",
      render: (ticket) => (
        <Button
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedTicketId(ticket.id);
          }}
          leftIcon={<Eye size={14} />}
        >
          Chi tiết ({ticket.messageCount ?? 0})
        </Button>
      ),
    },
  ];

  return (
    <div className="platform-stack">
      <Card>
        <CardHeader
          eyebrow="Customer Support Center"
          title="Yêu cầu hỗ trợ & Khiếu nại của tôi"
          subtitle="Gửi yêu cầu hỗ trợ đặt phòng, thanh toán, tài khoản, dịch vụ hoặc khiếu nại và theo dõi phản hồi từ đội ngũ CloudStay."
          actions={(
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <Button
                variant="outline"
                size="sm"
                onClick={loadTickets}
                leftIcon={<RefreshCcw size={15} aria-hidden="true" />}
              >
                Làm mới
              </Button>
              <Button
                variant="accent"
                size="sm"
                onClick={openCreateModal}
                leftIcon={<Plus size={16} aria-hidden="true" />}
              >
                Tạo yêu cầu hỗ trợ
              </Button>
            </div>
          )}
        />
        <CardBody>
          <div className="platform-stack" style={{ gap: 14 }}>
            <div className="inline-notice" style={{ marginTop: 0 }}>
              <HelpCircle size={15} style={{ display: "inline", verticalAlign: "middle", marginRight: 6 }} />
              Bạn có thể tham khảo câu trả lời nhanh tại{" "}
              <Link className="text-link" to="/help">
                Trung tâm Trợ giúp & FAQ
              </Link>{" "}
              trước khi tạo yêu cầu mới.
            </div>

            <div className="filter-bar">
              <Tabs
                items={TICKET_STATUS_TABS}
                value={statusFilter}
                onChange={(next) => {
                  setStatusFilter(next);
                  setPage(1);
                }}
                ariaLabel="Lọc theo trạng thái yêu cầu"
              />
              <div className="filter-bar__control">
                <Select
                  aria-label="Lọc theo phân loại yêu cầu"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(1);
                  }}
                  options={[{ value: "all", label: "Mọi phân loại" }, ...TICKET_CATEGORY_OPTIONS]}
                />
              </div>
              <div className="filter-bar__search">
                <SearchInput
                  aria-label="Tìm theo mã hoặc tiêu đề yêu cầu"
                  placeholder="Tìm mã SUP-, tiêu đề hoặc mã đơn…"
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  onClear={() => setSearchDraft("")}
                />
              </div>
            </div>

            <DataTable
              columns={columns}
              rows={tickets}
              loading={status === "loading"}
              error={status === "error" ? error : ""}
              onRetry={loadTickets}
              onRowClick={(ticket) => setSelectedTicketId(ticket.id)}
              caption="Danh sách yêu cầu hỗ trợ của bạn"
              emptyTitle="Chưa có yêu cầu hỗ trợ nào"
              emptyMessage="Khi cần hỗ trợ đặt phòng, thanh toán hoặc gửi khiếu nại, bạn có thể tạo yêu cầu ngay tại đây."
              emptyAction={(
                <Button variant="primary" size="sm" onClick={openCreateModal} leftIcon={<Plus size={15} />}>
                  Tạo yêu cầu đầu tiên
                </Button>
              )}
            />

            <Pagination
              page={page}
              limit={PAGE_SIZE}
              total={meta?.total ?? null}
              itemCount={tickets.length}
              onPageChange={setPage}
              ariaLabel="Phân trang yêu cầu hỗ trợ"
            />
          </div>
        </CardBody>
      </Card>

      <Modal
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        eyebrow="Hỗ trợ & Khiếu nại"
        title="Tạo yêu cầu hỗ trợ mới"
        subtitle="Chọn đúng phân loại để nhân viên Support tiếp nhận và xử lý nhanh nhất."
        closeDisabled={creating}
      >
        <form className="stack-form" onSubmit={submitCreate} noValidate>
          <div className="form-grid form-grid--two">
            <FormField label="Phân loại yêu cầu" htmlFor="support-create-category" required>
              <Select
                id="support-create-category"
                value={form.category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                options={TICKET_CATEGORY_OPTIONS}
              />
            </FormField>

            <FormField label="Mức độ ưu tiên" htmlFor="support-create-priority" required>
              <Select
                id="support-create-priority"
                value={form.priority}
                onChange={(e) => setForm((c) => ({ ...c, priority: e.target.value }))}
                options={TICKET_PRIORITY_OPTIONS}
              />
            </FormField>
          </div>

          <div className="form-grid form-grid--two">
            <FormField
              label="Tiêu đề yêu cầu"
              htmlFor="support-create-subject"
              error={formErrors.subject}
              required
            >
              <Input
                id="support-create-subject"
                value={form.subject}
                onChange={(e) => {
                  setForm((c) => ({ ...c, subject: e.target.value }));
                  setFormErrors((c) => ({ ...c, subject: undefined }));
                }}
                invalid={Boolean(formErrors.subject)}
                placeholder="Ví dụ: Cần hỗ trợ đổi giờ nhận phòng"
              />
            </FormField>

            <FormField
              label="Mã đặt phòng liên quan"
              htmlFor="support-create-booking-code"
              optionalLabel="(nếu có)"
            >
              <Input
                id="support-create-booking-code"
                value={form.bookingCode}
                onChange={(e) => setForm((c) => ({ ...c, bookingCode: e.target.value }))}
                placeholder="Ví dụ: CS-DEMO26"
              />
            </FormField>
          </div>

          <FormField
            label="Nội dung chi tiết"
            htmlFor="support-create-description"
            error={formErrors.description}
            required
          >
            <Textarea
              id="support-create-description"
              rows={4}
              maxLength={2000}
              showCount
              value={form.description}
              onChange={(e) => {
                setForm((c) => ({ ...c, description: e.target.value }));
                setFormErrors((c) => ({ ...c, description: undefined }));
              }}
              invalid={Boolean(formErrors.description)}
              placeholder="Mô tả rõ tình huống bạn gặp phải, thời gian hoặc thông tin cần kiểm tra…"
            />
          </FormField>

          {submitError && (
            <div className="form-alert form-alert--error" role="alert">
              {submitError}
            </div>
          )}

          <div className="ui-modal__footer">
            <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={creating}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={creating} disabled={creating}>
              {creating ? "Đang gửi…" : "Gửi yêu cầu"}
            </Button>
          </div>
        </form>
      </Modal>

      <TicketDetailDrawer
        ticketId={selectedTicketId}
        open={Boolean(selectedTicketId)}
        onClose={() => setSelectedTicketId(null)}
        mode="customer"
        onUpdated={loadTickets}
      />
    </div>
  );
}
