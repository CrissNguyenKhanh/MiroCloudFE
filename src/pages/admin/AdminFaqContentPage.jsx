import { useCallback, useEffect, useState } from "react";
import { Edit3, Eye, EyeOff, Plus, RefreshCcw, Trash2 } from "lucide-react";
import { api } from "../../api";
import { getErrorMessage } from "../../api/errors";
import { useToast } from "../../contexts/ToastContext";
import { useTranslation } from "react-i18next";
import {
  FAQ_CATEGORY_META,
  FAQ_CATEGORY_OPTIONS,
  getFaqCategoryLabel,
} from "../../features/platform/support/supportConfig";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  FormField,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Select,
  Switch,
  Tabs,
  Textarea,
} from "../../shared/ui";

const emptyFaqForm = {
  category: "GENERAL",
  question: "",
  answer: "",
  sortOrder: "0",
  isPublished: true,
};

const emptyContentForm = {
  slug: "",
  contentType: "POLICY",
  title: "",
  summary: "",
  body: "",
  sortOrder: "0",
  isPublished: true,
};

export default function AdminFaqContentPage() {
  const { t, i18n } = useTranslation(["admin", "common"]);
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  const [activeTab, setActiveTab] = useState("faqs");

  const [faqs, setFaqs] = useState([]);
  const [faqStatus, setFaqStatus] = useState("loading");
  const [faqError, setFaqError] = useState("");
  const [faqCategoryFilter, setFaqCategoryFilter] = useState("all");
  const [faqPublishFilter, setFaqPublishFilter] = useState("all");
  const [faqSearch, setFaqSearch] = useState("");

  const [faqModalOpen, setFaqModalOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState(null);
  const [faqForm, setFaqForm] = useState(emptyFaqForm);
  const [faqFormErrors, setFaqFormErrors] = useState({});
  const [savingFaq, setSavingFaq] = useState(false);
  const [deleteFaqTarget, setDeleteFaqTarget] = useState(null);
  const [deletingFaq, setDeletingFaq] = useState(false);

  const [contents, setContents] = useState([]);
  const [contentStatus, setContentStatus] = useState("loading");
  const [contentError, setContentError] = useState("");
  const [contentModalOpen, setContentModalOpen] = useState(false);
  const [editingContent, setEditingContent] = useState(null);
  const [contentForm, setContentForm] = useState(emptyContentForm);
  const [contentFormErrors, setContentFormErrors] = useState({});
  const [savingContent, setSavingContent] = useState(false);

  const { showToast } = useToast();

  const loadFaqs = useCallback(async () => {
    setFaqStatus("loading");
    setFaqError("");
    try {
      const result = await api.content.adminListFaqs({
        ...(faqCategoryFilter !== "all" ? { category: faqCategoryFilter } : {}),
        ...(faqPublishFilter !== "all" ? { published: faqPublishFilter } : {}),
        ...(faqSearch.trim() ? { q: faqSearch.trim() } : {}),
      });
      setFaqs(result.data ?? []);
      setFaqStatus("success");
    } catch (err) {
      setFaqError(getErrorMessage(err, "Không thể tải danh sách FAQ."));
      setFaqStatus("error");
    }
  }, [faqCategoryFilter, faqPublishFilter, faqSearch]);

  const loadContents = useCallback(async () => {
    setContentStatus("loading");
    setContentError("");
    try {
      const result = await api.content.adminListContents();
      setContents(result.data ?? []);
      setContentStatus("success");
    } catch (err) {
      setContentError(getErrorMessage(err, "Không thể tải nội dung chính sách."));
      setContentStatus("error");
    }
  }, []);

  useEffect(() => {
    loadFaqs();
  }, [loadFaqs]);

  useEffect(() => {
    loadContents();
  }, [loadContents]);

  const openCreateFaq = () => {
    setEditingFaq(null);
    setFaqForm(emptyFaqForm);
    setFaqFormErrors({});
    setFaqModalOpen(true);
  };

  const openEditFaq = (faq) => {
    setEditingFaq(faq);
    setFaqForm({
      category: faq.category || "GENERAL",
      question: faq.question || "",
      answer: faq.answer || "",
      sortOrder: String(faq.sortOrder ?? 0),
      isPublished: Boolean(faq.isPublished),
    });
    setFaqFormErrors({});
    setFaqModalOpen(true);
  };

  const submitFaq = async (event) => {
    event.preventDefault();
    if (savingFaq) return;

    const nextErrors = {};
    if (faqForm.question.trim().length < 5) {
      nextErrors.question = "Câu hỏi phải có ít nhất 5 ký tự.";
    }
    if (faqForm.answer.trim().length < 5) {
      nextErrors.answer = "Câu trả lời phải có ít nhất 5 ký tự.";
    }
    setFaqFormErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSavingFaq(true);
    try {
      const payload = {
        category: faqForm.category,
        question: faqForm.question.trim(),
        answer: faqForm.answer.trim(),
        sortOrder: Number(faqForm.sortOrder) || 0,
        isPublished: Boolean(faqForm.isPublished),
      };
      if (editingFaq) {
        await api.content.adminUpdateFaq(editingFaq.id, payload);
        showToast("Đã cập nhật câu hỏi FAQ.");
      } else {
        await api.content.adminCreateFaq(payload);
        showToast("Đã thêm câu hỏi FAQ mới.");
      }
      setFaqModalOpen(false);
      await loadFaqs();
    } catch (err) {
      showToast(getErrorMessage(err, "Không thể lưu FAQ."), "error");
    } finally {
      setSavingFaq(false);
    }
  };

  const toggleFaqVisibility = async (faq) => {
    try {
      await api.content.adminUpdateFaq(faq.id, { isPublished: !faq.isPublished });
      showToast(faq.isPublished ? "Đã ẩn FAQ khỏi trang công khai." : "Đã hiển thị FAQ công khai.");
      await loadFaqs();
    } catch (err) {
      showToast(getErrorMessage(err, "Không thể thay đổi trạng thái FAQ."), "error");
    }
  };

  const confirmDeleteFaq = async () => {
    if (!deleteFaqTarget || deletingFaq) return;
    setDeletingFaq(true);
    try {
      await api.content.adminDeleteFaq(deleteFaqTarget.id);
      setDeleteFaqTarget(null);
      showToast("Đã xóa mục FAQ.");
      await loadFaqs();
    } catch (err) {
      showToast(getErrorMessage(err, "Không thể xóa FAQ."), "error");
    } finally {
      setDeletingFaq(false);
    }
  };

  const openCreateContent = () => {
    setEditingContent(null);
    setContentForm(emptyContentForm);
    setContentFormErrors({});
    setContentModalOpen(true);
  };

  const openEditContent = (item) => {
    setEditingContent(item);
    setContentForm({
      slug: item.slug || "",
      contentType: item.contentType || "POLICY",
      title: item.title || "",
      summary: item.summary || "",
      body: item.body || "",
      sortOrder: String(item.sortOrder ?? 0),
      isPublished: Boolean(item.isPublished),
    });
    setContentFormErrors({});
    setContentModalOpen(true);
  };

  const submitContent = async (event) => {
    event.preventDefault();
    if (savingContent) return;

    const nextErrors = {};
    if (!editingContent && !/^[a-z0-9-]{3,80}$/.test(contentForm.slug.trim().toLowerCase())) {
      nextErrors.slug = "Slug gồm 3–80 ký tự chữ thường, số và dấu gạch ngang.";
    }
    if (contentForm.title.trim().length < 3) {
      nextErrors.title = "Tiêu đề cần ít nhất 3 ký tự.";
    }
    if (contentForm.body.trim().length < 10) {
      nextErrors.body = "Nội dung cần ít nhất 10 ký tự.";
    }
    setContentFormErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSavingContent(true);
    try {
      if (editingContent) {
        await api.content.adminUpdateContent(editingContent.id, {
          contentType: contentForm.contentType,
          title: contentForm.title.trim(),
          summary: contentForm.summary.trim(),
          body: contentForm.body.trim(),
          sortOrder: Number(contentForm.sortOrder) || 0,
          isPublished: Boolean(contentForm.isPublished),
        });
        showToast("Đã cập nhật nội dung chính sách.");
      } else {
        await api.content.adminCreateContent({
          slug: contentForm.slug.trim().toLowerCase(),
          contentType: contentForm.contentType,
          title: contentForm.title.trim(),
          summary: contentForm.summary.trim(),
          body: contentForm.body.trim(),
          sortOrder: Number(contentForm.sortOrder) || 0,
          isPublished: Boolean(contentForm.isPublished),
        });
        showToast("Đã tạo nội dung chính sách mới.");
      }
      setContentModalOpen(false);
      await loadContents();
    } catch (err) {
      showToast(getErrorMessage(err, "Không thể lưu nội dung website."), "error");
    } finally {
      setSavingContent(false);
    }
  };

  const toggleContentVisibility = async (item) => {
    try {
      await api.content.adminUpdateContent(item.id, { isPublished: !item.isPublished });
      showToast(item.isPublished ? "Đã ẩn nội dung khỏi trang công khai." : "Đã công khai nội dung.");
      await loadContents();
    } catch (err) {
      showToast(getErrorMessage(err, "Không thể thay đổi trạng thái hiển thị."), "error");
    }
  };

  const faqColumns = [
    {
      key: "question",
      label: isEn ? `${t("admin:cms.questionLabel")} & Answer` : "Câu hỏi & Trả lời",
      render: (faq) => (
        <div className="user-cell__copy">
          <strong>{faq.question}</strong>
          <small style={{ whiteSpace: "normal" }}>
            {faq.answer?.length > 110 ? `${faq.answer.slice(0, 110)}…` : faq.answer}
          </small>
        </div>
      ),
    },
    {
      key: "category",
      label: t("admin:cms.categoryLabel"),
      render: (faq) => (
        <Badge tone="navy">{getFaqCategoryLabel(faq.category, i18n.language)}</Badge>
      ),
    },
    {
      key: "sortOrder",
      label: t("admin:cms.sortOrderLabel"),
      render: (faq) => <code>{faq.sortOrder}</code>,
    },
    {
      key: "visibility",
      label: t("admin:cms.statusLabel"),
      render: (faq) => (
        <Badge tone={faq.isPublished ? "success" : "neutral"} dot>
          {faq.isPublished
            ? (isEn ? "Published" : "Công khai")
            : (isEn ? "Hidden" : "Đang ẩn")}
        </Badge>
      ),
    },
    {
      key: "actions",
      label: isEn ? "Actions" : "Thao tác",
      align: "right",
      render: (faq) => (
        <div className="row-actions">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => toggleFaqVisibility(faq)}
            leftIcon={faq.isPublished ? <EyeOff size={14} /> : <Eye size={14} />}
          >
            {faq.isPublished
              ? (isEn ? t("admin:cms.hide") : "Ẩn")
              : (isEn ? t("admin:cms.publish") : "Hiển thị")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => openEditFaq(faq)}
            leftIcon={<Edit3 size={14} />}
          >
            {isEn ? "Edit" : "Sửa"}
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => setDeleteFaqTarget(faq)}
            leftIcon={<Trash2 size={14} />}
          >
            {isEn ? "Delete" : "Xóa"}
          </Button>
        </div>
      ),
    },
  ];

  const contentColumns = [
    {
      key: "title",
      label: "Chính sách / Nội dung",
      render: (item) => (
        <div className="user-cell__copy">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <code>{item.slug}</code>
            <Badge tone={item.contentType === "POLICY" ? "navy" : "gold"}>
              {item.contentType === "POLICY" ? "Chính sách" : "Hướng dẫn"}
            </Badge>
          </div>
          <strong>{item.title}</strong>
          {item.summary && <small style={{ whiteSpace: "normal" }}>{item.summary}</small>}
        </div>
      ),
    },
    {
      key: "visibility",
      label: "Hiển thị",
      render: (item) => (
        <Badge tone={item.isPublished ? "success" : "neutral"} dot>
          {item.isPublished ? "Công khai" : "Đang ẩn"}
        </Badge>
      ),
    },
    {
      key: "actions",
      label: "Thao tác",
      align: "right",
      render: (item) => (
        <div className="row-actions">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => toggleContentVisibility(item)}
            leftIcon={item.isPublished ? <EyeOff size={14} /> : <Eye size={14} />}
          >
            {item.isPublished ? "Ẩn" : "Hiển thị"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => openEditContent(item)}
            leftIcon={<Edit3 size={14} />}
          >
            Sửa
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="admin-page platform-stack">
      <PageHeader
        eyebrow="Basic Website CMS"
        title="Quản lý FAQ & Nội dung Website"
        description="Tạo, chỉnh sửa, ẩn/hiển thị câu hỏi thường gặp và các nội dung chính sách cơ bản hiển thị tại Help Center."
        actions={(
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button
              variant="outline"
              size="sm"
              to="/help"
              leftIcon={<Eye size={15} />}
            >
              Xem Help Center
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={activeTab === "faqs" ? loadFaqs : loadContents}
              leftIcon={<RefreshCcw size={15} />}
            >
              Làm mới
            </Button>
            <Button
              variant="accent"
              size="sm"
              onClick={activeTab === "faqs" ? openCreateFaq : openCreateContent}
              leftIcon={<Plus size={16} />}
            >
              {activeTab === "faqs" ? "Thêm FAQ" : "Thêm chính sách"}
            </Button>
          </div>
        )}
      />

      <Tabs
        items={[
          { value: "faqs", label: "Câu hỏi thường gặp (FAQ)", count: faqs.length },
          { value: "contents", label: "Chính sách & Nội dung", count: contents.length },
        ]}
        value={activeTab}
        onChange={setActiveTab}
        ariaLabel="Chuyển mục quản lý nội dung"
      />

      {activeTab === "faqs" ? (
        <div className="platform-stack">
          <div className="filter-bar">
            <div className="filter-bar__search">
              <SearchInput
                aria-label="Tìm FAQ"
                placeholder="Tìm theo câu hỏi hoặc câu trả lời…"
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                onClear={() => setFaqSearch("")}
              />
            </div>
            <div className="filter-bar__control">
              <Select
                aria-label="Lọc chủ đề FAQ"
                value={faqCategoryFilter}
                onChange={(e) => setFaqCategoryFilter(e.target.value)}
                options={[{ value: "all", label: "Mọi chủ đề" }, ...FAQ_CATEGORY_OPTIONS]}
              />
            </div>
            <div className="filter-bar__control">
              <Select
                aria-label="Lọc trạng thái công khai FAQ"
                value={faqPublishFilter}
                onChange={(e) => setFaqPublishFilter(e.target.value)}
                options={[
                  { value: "all", label: "Mọi trạng thái" },
                  { value: "true", label: "Đang công khai" },
                  { value: "false", label: "Đang ẩn" },
                ]}
              />
            </div>
          </div>

          <DataTable
            columns={faqColumns}
            rows={faqs}
            loading={faqStatus === "loading"}
            error={faqStatus === "error" ? faqError : ""}
            onRetry={loadFaqs}
            caption="Danh sách câu hỏi thường gặp"
            emptyTitle="Chưa có câu hỏi FAQ"
            emptyMessage="Tạo câu hỏi mới để hiển thị cho khách hàng tại Trung tâm Trợ giúp."
          />
        </div>
      ) : (
        <DataTable
          columns={contentColumns}
          rows={contents}
          loading={contentStatus === "loading"}
          error={contentStatus === "error" ? contentError : ""}
          onRetry={loadContents}
          caption="Danh sách chính sách và nội dung website"
          emptyTitle="Chưa có nội dung chính sách"
          emptyMessage="Thêm nội dung chính sách cơ bản để hiển thị công khai tại Help Center."
        />
      )}

      {/* Create / Edit FAQ Modal */}
      <Modal
        open={faqModalOpen}
        onClose={() => !savingFaq && setFaqModalOpen(false)}
        eyebrow="FAQ CMS"
        title={editingFaq ? "Chỉnh sửa FAQ" : "Thêm câu hỏi thường gặp"}
        closeDisabled={savingFaq}
      >
        <form className="stack-form" onSubmit={submitFaq} noValidate>
          <div className="form-grid form-grid--two">
            <FormField label="Chủ đề" htmlFor="faq-form-category" required>
              <Select
                id="faq-form-category"
                value={faqForm.category}
                onChange={(e) => setFaqForm((c) => ({ ...c, category: e.target.value }))}
                options={FAQ_CATEGORY_OPTIONS}
              />
            </FormField>
            <FormField label="Thứ tự hiển thị" htmlFor="faq-form-order">
              <Input
                id="faq-form-order"
                type="number"
                min="0"
                max="9999"
                value={faqForm.sortOrder}
                onChange={(e) => setFaqForm((c) => ({ ...c, sortOrder: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Câu hỏi" htmlFor="faq-form-question" error={faqFormErrors.question} required>
            <Input
              id="faq-form-question"
              value={faqForm.question}
              onChange={(e) => {
                setFaqForm((c) => ({ ...c, question: e.target.value }));
                setFaqFormErrors((c) => ({ ...c, question: undefined }));
              }}
              invalid={Boolean(faqFormErrors.question)}
              placeholder="Ví dụ: Có thể hủy phòng miễn phí trước bao lâu?"
            />
          </FormField>

          <FormField label="Câu trả lời" htmlFor="faq-form-answer" error={faqFormErrors.answer} required>
            <Textarea
              id="faq-form-answer"
              rows={4}
              maxLength={3000}
              showCount
              value={faqForm.answer}
              onChange={(e) => {
                setFaqForm((c) => ({ ...c, answer: e.target.value }));
                setFaqFormErrors((c) => ({ ...c, answer: undefined }));
              }}
              invalid={Boolean(faqFormErrors.answer)}
              placeholder="Nhập nội dung giải đáp rõ ràng cho khách hàng…"
            />
          </FormField>

          <Switch
            id="faq-form-published"
            label="Hiển thị công khai tại Help Center"
            checked={faqForm.isPublished}
            onChange={(checked) => setFaqForm((c) => ({ ...c, isPublished: checked }))}
          />

          <div className="ui-modal__footer">
            <Button variant="ghost" onClick={() => setFaqModalOpen(false)} disabled={savingFaq}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={savingFaq} disabled={savingFaq}>
              {savingFaq ? "Đang lưu…" : editingFaq ? "Lưu thay đổi" : "Tạo FAQ"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete FAQ Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteFaqTarget)}
        onClose={() => !deletingFaq && setDeleteFaqTarget(null)}
        onConfirm={confirmDeleteFaq}
        tone="accent"
        title="Xóa câu hỏi FAQ?"
        description="Mục FAQ này sẽ bị xóa vĩnh viễn khỏi cơ sở dữ liệu."
        confirmLabel="Xóa FAQ"
        loading={deletingFaq}
        details={deleteFaqTarget && <strong>{deleteFaqTarget.question}</strong>}
      />

      {/* Create / Edit Website Content Modal */}
      <Modal
        open={contentModalOpen}
        onClose={() => !savingContent && setContentModalOpen(false)}
        eyebrow="Policy Content CMS"
        title={editingContent ? "Chỉnh sửa nội dung chính sách" : "Thêm nội dung chính sách"}
        closeDisabled={savingContent}
      >
        <form className="stack-form" onSubmit={submitContent} noValidate>
          <div className="form-grid form-grid--two">
            <FormField label="Mã định danh (Slug)" htmlFor="content-form-slug" error={contentFormErrors.slug} required>
              <Input
                id="content-form-slug"
                disabled={Boolean(editingContent)}
                value={contentForm.slug}
                onChange={(e) => {
                  setContentForm((c) => ({ ...c, slug: e.target.value }));
                  setContentFormErrors((c) => ({ ...c, slug: undefined }));
                }}
                invalid={Boolean(contentFormErrors.slug)}
                placeholder="vi-du-chinh-sach"
              />
            </FormField>
            <FormField label="Loại nội dung" htmlFor="content-form-type">
              <Select
                id="content-form-type"
                value={contentForm.contentType}
                onChange={(e) => setContentForm((c) => ({ ...c, contentType: e.target.value }))}
                options={[
                  { value: "POLICY", label: "Chính sách (POLICY)" },
                  { value: "GUIDE", label: "Hướng dẫn (GUIDE)" },
                ]}
              />
            </FormField>
          </div>

          <div className="form-grid form-grid--two">
            <FormField label="Tiêu đề" htmlFor="content-form-title" error={contentFormErrors.title} required>
              <Input
                id="content-form-title"
                value={contentForm.title}
                onChange={(e) => {
                  setContentForm((c) => ({ ...c, title: e.target.value }));
                  setContentFormErrors((c) => ({ ...c, title: undefined }));
                }}
                invalid={Boolean(contentFormErrors.title)}
                placeholder="Chính sách nhận phòng"
              />
            </FormField>
            <FormField label="Thứ tự hiển thị" htmlFor="content-form-order">
              <Input
                id="content-form-order"
                type="number"
                min="0"
                max="9999"
                value={contentForm.sortOrder}
                onChange={(e) => setContentForm((c) => ({ ...c, sortOrder: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Tóm tắt ngắn" htmlFor="content-form-summary" optionalLabel="(tùy chọn)">
            <Input
              id="content-form-summary"
              value={contentForm.summary}
              onChange={(e) => setContentForm((c) => ({ ...c, summary: e.target.value }))}
              placeholder="Mô tả ngắn gọn về chính sách…"
            />
          </FormField>

          <FormField label="Nội dung chi tiết" htmlFor="content-form-body" error={contentFormErrors.body} required>
            <Textarea
              id="content-form-body"
              rows={5}
              maxLength={5000}
              showCount
              value={contentForm.body}
              onChange={(e) => {
                setContentForm((c) => ({ ...c, body: e.target.value }));
                setContentFormErrors((c) => ({ ...c, body: undefined }));
              }}
              invalid={Boolean(contentFormErrors.body)}
              placeholder="Nhập toàn văn nội dung chính sách…"
            />
          </FormField>

          <Switch
            id="content-form-published"
            label="Hiển thị công khai tại Help Center"
            checked={contentForm.isPublished}
            onChange={(checked) => setContentForm((c) => ({ ...c, isPublished: checked }))}
          />

          <div className="ui-modal__footer">
            <Button variant="ghost" onClick={() => setContentModalOpen(false)} disabled={savingContent}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={savingContent} disabled={savingContent}>
              {savingContent ? "Đang lưu…" : editingContent ? "Lưu thay đổi" : "Tạo nội dung"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
