import { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Globe2, Info, PhoneCall, RefreshCcw, RotateCcw, Save } from "lucide-react";
import { api } from "../../api";
import { getErrorMessage } from "../../api/errors";
import { usePublicSettings } from "../../contexts/PublicSettingsContext";
import { useToast } from "../../contexts/ToastContext";
import { useTranslation } from "react-i18next";
import {
  Button,
  Card,
  CardHeader,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
} from "../../shared/ui";

const TIMEZONE_OPTIONS = [
  { value: "Asia/Ho_Chi_Minh", label: "Asia/Ho_Chi_Minh (UTC+07:00)" },
  { value: "Asia/Bangkok", label: "Asia/Bangkok (UTC+07:00)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (UTC+08:00)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (UTC+09:00)" },
  { value: "UTC", label: "UTC" },
];

const EMPTY_FORM = {
  system_name: "",
  hotel_name: "",
  default_language: "vi",
  timezone: "Asia/Ho_Chi_Minh",
  contact_hotline: "",
  contact_email: "",
  hotel_address: "",
  support_hours: "",
  default_check_in_time: "14:00",
  default_check_out_time: "12:00",
  cancellation_notice_hours: "24",
  currency: "VND",
  check_in_note: "",
};

function rowsToForm(rows = []) {
  const map = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  const policies = map.public_policies ?? {};
  return {
    system_name: map.system_name ?? "",
    hotel_name: map.hotel_name ?? "",
    default_language: map.default_language ?? "vi",
    timezone: map.timezone ?? "Asia/Ho_Chi_Minh",
    contact_hotline: map.contact_hotline ?? "",
    contact_email: map.contact_email ?? "",
    hotel_address: map.hotel_address ?? "",
    support_hours: map.support_hours ?? "",
    default_check_in_time: map.default_check_in_time ?? "14:00",
    default_check_out_time: map.default_check_out_time ?? "12:00",
    cancellation_notice_hours: String(policies.cancellation_notice_hours ?? 24),
    currency: policies.currency ?? "VND",
    check_in_note: policies.check_in_note ?? "",
  };
}

export default function AdminSettingsPage() {
  const { t, i18n } = useTranslation(["admin", "common"]);
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  const [initialForm, setInitialForm] = useState(EMPTY_FORM);
  const [form, setForm] = useState(EMPTY_FORM);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const { refreshSettings } = usePublicSettings();
  const { showToast } = useToast();

  const loadSettings = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      const result = await api.identity.listAdminSettings();
      const mapped = rowsToForm(result.data ?? []);
      setInitialForm(mapped);
      setForm(mapped);
      setErrors({});
      setStatus("success");
    } catch (loadError) {
      setError(getErrorMessage(loadError, "Không thể tải cấu hình hệ thống."));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(initialForm),
    [form, initialForm],
  );

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const resetChanges = () => {
    setForm(initialForm);
    setErrors({});
  };

  const validate = () => {
    const next = {};
    if (!form.system_name.trim() || form.system_name.trim().length > 100) {
      next.system_name = "Tên hệ thống từ 1 đến 100 ký tự.";
    }
    if (!form.hotel_name.trim() || form.hotel_name.trim().length > 120) {
      next.hotel_name = "Tên khách sạn từ 1 đến 120 ký tự.";
    }
    if (!form.contact_hotline.trim() || form.contact_hotline.trim().length < 6 || form.contact_hotline.trim().length > 30) {
      next.contact_hotline = "Hotline từ 6 đến 30 ký tự.";
    }
    if (!/^\S+@\S+\.\S+$/.test(form.contact_email.trim())) {
      next.contact_email = "Email liên hệ không hợp lệ.";
    }
    if (form.hotel_address.trim().length < 2 || form.hotel_address.trim().length > 250) {
      next.hotel_address = "Địa chỉ khách sạn từ 2 đến 250 ký tự.";
    }
    if (!form.support_hours.trim() || form.support_hours.trim().length > 100) {
      next.support_hours = "Khung giờ hỗ trợ từ 1 đến 100 ký tự.";
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.default_check_in_time)) {
      next.default_check_in_time = "Giờ nhận phòng phải theo định dạng HH:MM (00:00–23:59).";
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.default_check_out_time)) {
      next.default_check_out_time = "Giờ trả phòng phải theo định dạng HH:MM (00:00–23:59).";
    }
    const hours = Number(form.cancellation_notice_hours);
    if (!Number.isInteger(hours) || hours < 0 || hours > 720) {
      next.cancellation_notice_hours = "Số giờ báo hủy phải là số nguyên từ 0 đến 720.";
    }
    if (form.check_in_note.trim().length > 300) {
      next.check_in_note = "Ghi chú nhận phòng tối đa 300 ký tự.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving || !isDirty || !validate()) return;

    const payload = {};
    const scalarKeys = [
      "system_name",
      "hotel_name",
      "default_language",
      "timezone",
      "contact_hotline",
      "contact_email",
      "hotel_address",
      "support_hours",
      "default_check_in_time",
      "default_check_out_time",
    ];
    scalarKeys.forEach((key) => {
      if (form[key] !== initialForm[key]) {
        payload[key] = typeof form[key] === "string" ? form[key].trim() : form[key];
      }
    });

    if (
      form.cancellation_notice_hours !== initialForm.cancellation_notice_hours ||
      form.currency !== initialForm.currency ||
      form.check_in_note !== initialForm.check_in_note
    ) {
      payload.public_policies = {
        cancellation_notice_hours: Number(form.cancellation_notice_hours),
        currency: form.currency,
        check_in_note: form.check_in_note.trim(),
      };
    }

    setSaving(true);
    try {
      const result = await api.identity.updateAdminSettings(payload);
      const refreshed = rowsToForm(result.data ?? []);
      setInitialForm(refreshed);
      setForm(refreshed);
      await refreshSettings();
      showToast("Đã lưu cấu hình hệ thống.");
    } catch (saveError) {
      showToast(getErrorMessage(saveError, "Không thể cập nhật cài đặt."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-page platform-stack">
      <PageHeader
        eyebrow={isEn ? t("admin:settings.eyebrow") : "Platform Settings"}
        title={isEn ? t("admin:settings.title") : "Cài đặt hệ thống"}
        description={
          isEn
            ? t("admin:settings.subtitle")
            : "Quản lý các thông số hiển thị công khai và vận hành trong allow-list của Identity Service."
        }
        actions={(
          <Button
            variant="outline"
            size="sm"
            onClick={loadSettings}
            leftIcon={<RefreshCcw size={15} aria-hidden="true" />}
          >
            {isEn ? t("common:app.refresh") : "Tải lại"}
          </Button>
        )}
      />

      {status === "loading" && <LoadingState label="Đang tải cấu hình hệ thống…" />}
      {status === "error" && <ErrorState message={error} onRetry={loadSettings} />}
      {status === "success" && (
        <form className="platform-stack" onSubmit={submit} noValidate>
          <Card>
            <CardHeader
              eyebrow="General"
              title="Thông tin chung"
              subtitle="Tên nền tảng, thương hiệu khách sạn, ngôn ngữ và múi giờ chuẩn."
              actions={<Globe2 size={18} style={{ color: "var(--cs-navy-800)" }} aria-hidden="true" />}
            />
            <div className="form-grid form-grid--two">
              <FormField label="Tên hệ thống" htmlFor="set-system-name" error={errors.system_name} required>
                <Input id="set-system-name" name="system_name" value={form.system_name} onChange={update} invalid={Boolean(errors.system_name)} />
              </FormField>
              <FormField label="Tên khách sạn" htmlFor="set-hotel-name" error={errors.hotel_name} required>
                <Input id="set-hotel-name" name="hotel_name" value={form.hotel_name} onChange={update} invalid={Boolean(errors.hotel_name)} />
              </FormField>
              <FormField label="Ngôn ngữ mặc định" htmlFor="set-default-language">
                <Select
                  id="set-default-language"
                  name="default_language"
                  value={form.default_language}
                  onChange={update}
                  options={[
                    { value: "vi", label: "Tiếng Việt (vi)" },
                    { value: "en", label: "English (en)" },
                  ]}
                />
              </FormField>
              <FormField label="Múi giờ vận hành (IANA)" htmlFor="set-timezone">
                <Select
                  id="set-timezone"
                  name="timezone"
                  value={form.timezone}
                  onChange={update}
                  options={
                    TIMEZONE_OPTIONS.some((o) => o.value === form.timezone)
                      ? TIMEZONE_OPTIONS
                      : [{ value: form.timezone, label: form.timezone }, ...TIMEZONE_OPTIONS]
                  }
                />
              </FormField>
            </div>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Contact Information"
              title="Thông tin liên hệ & hỗ trợ"
              subtitle="Được đồng bộ xuống Footer và các trang thông tin công khai."
              actions={<PhoneCall size={18} style={{ color: "var(--cs-navy-800)" }} aria-hidden="true" />}
            />
            <div className="form-grid form-grid--two">
              <FormField label="Hotline hỗ trợ" htmlFor="set-hotline" error={errors.contact_hotline} required>
                <Input id="set-hotline" name="contact_hotline" value={form.contact_hotline} onChange={update} invalid={Boolean(errors.contact_hotline)} />
              </FormField>
              <FormField label="Email liên hệ" htmlFor="set-email" error={errors.contact_email} required>
                <Input id="set-email" type="email" name="contact_email" value={form.contact_email} onChange={update} invalid={Boolean(errors.contact_email)} />
              </FormField>
              <FormField label="Địa chỉ khách sạn" htmlFor="set-address" error={errors.hotel_address} required>
                <Input id="set-address" name="hotel_address" value={form.hotel_address} onChange={update} invalid={Boolean(errors.hotel_address)} />
              </FormField>
              <FormField label="Khung giờ hỗ trợ" htmlFor="set-support-hours" error={errors.support_hours} required>
                <Input id="set-support-hours" name="support_hours" value={form.support_hours} onChange={update} invalid={Boolean(errors.support_hours)} />
              </FormField>
            </div>
          </Card>

          <Card>
            <CardHeader
              eyebrow="Hotel Information"
              title="Giờ nhận/trả phòng & Chính sách hiển thị"
              actions={<Building2 size={18} style={{ color: "var(--cs-navy-800)" }} aria-hidden="true" />}
            />
            <div className="inline-notice" style={{ marginTop: 0, marginBottom: 18 }}>
              <Info size={15} style={{ display: "inline", verticalAlign: "middle", marginRight: 6 }} />
              Thời gian nhận/trả phòng và chính sách tại đây là thông tin hiển thị công khai; quy tắc nghiệp vụ đặt phòng và deadline hủy vẫn do Booking Service quyết định.
            </div>
            <div className="form-grid form-grid--two">
              <FormField label="Giờ nhận phòng (HH:MM)" htmlFor="set-checkin" error={errors.default_check_in_time} required>
                <Input id="set-checkin" name="default_check_in_time" value={form.default_check_in_time} onChange={update} placeholder="14:00" invalid={Boolean(errors.default_check_in_time)} />
              </FormField>
              <FormField label="Giờ trả phòng (HH:MM)" htmlFor="set-checkout" error={errors.default_check_out_time} required>
                <Input id="set-checkout" name="default_check_out_time" value={form.default_check_out_time} onChange={update} placeholder="12:00" invalid={Boolean(errors.default_check_out_time)} />
              </FormField>
              <FormField label="Thông báo hủy trước (giờ)" htmlFor="set-cancel-hours" error={errors.cancellation_notice_hours} required>
                <Input id="set-cancel-hours" type="number" min="0" max="720" name="cancellation_notice_hours" value={form.cancellation_notice_hours} onChange={update} invalid={Boolean(errors.cancellation_notice_hours)} />
              </FormField>
              <FormField label="Tiền tệ hiển thị" htmlFor="set-currency">
                <Select
                  id="set-currency"
                  name="currency"
                  value={form.currency}
                  onChange={update}
                  options={[
                    { value: "VND", label: "VND (Đồng Việt Nam)" },
                    { value: "USD", label: "USD (Đô la Mỹ)" },
                  ]}
                />
              </FormField>
            </div>
            <div style={{ marginTop: 14 }}>
              <FormField label="Ghi chú nhận phòng công khai" htmlFor="set-checkin-note" error={errors.check_in_note} optionalLabel="(tùy chọn)">
                <Textarea
                  id="set-checkin-note"
                  name="check_in_note"
                  rows={3}
                  maxLength={300}
                  showCount
                  value={form.check_in_note}
                  onChange={update}
                  placeholder="Ví dụ: Vui lòng mang theo giấy tờ tùy thân khi nhận phòng…"
                  invalid={Boolean(errors.check_in_note)}
                />
              </FormField>
            </div>
          </Card>

          {isDirty && (
            <div className="unsaved-bar" role="status">
              <span>Bạn có thay đổi cài đặt chưa được lưu.</span>
              <div className="unsaved-bar__actions">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetChanges}
                  disabled={saving}
                  style={{ color: "#e2e8f0" }}
                  leftIcon={<RotateCcw size={15} />}
                >
                  Hủy thay đổi
                </Button>
                <Button
                  type="submit"
                  variant="accent"
                  size="sm"
                  loading={saving}
                  disabled={saving}
                  leftIcon={<Save size={15} />}
                >
                  {saving ? "Đang lưu…" : "Lưu cài đặt"}
                </Button>
              </div>
            </div>
          )}

          {!isDirty && (
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <Button type="submit" variant="primary" disabled leftIcon={<Save size={16} />}>
                Đã đồng bộ với máy chủ
              </Button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
