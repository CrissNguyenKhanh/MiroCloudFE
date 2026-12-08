import { useMemo, useState } from "react";
import { AlertTriangle, KeyRound, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../../../api";
import { getErrorMessage } from "../../../api/errors";
import { useAuth } from "../../../contexts/AuthContext";
import { useToast } from "../../../contexts/ToastContext";
import { evaluatePasswordStrength } from "../auth/passwordUtils";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  FormField,
  PasswordInput,
} from "../../../shared/ui";

export default function SecurityPage() {
  const { t, i18n } = useTranslation("account");
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const { invalidateSession } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const strength = useMemo(
    () => evaluatePasswordStrength(form.newPassword),
    [form.newPassword],
  );

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setSubmitError("");
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.currentPassword) {
      nextErrors.currentPassword = t("security.errCurrentRequired");
    }
    if (form.newPassword.length < 8 || form.newPassword.length > 72) {
      nextErrors.newPassword = t("security.errNewLength");
    } else if (form.newPassword === form.currentPassword) {
      nextErrors.newPassword = t("security.errDifferent");
    }
    if (form.confirmPassword !== form.newPassword) {
      nextErrors.confirmPassword = t("security.errConfirm");
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving || !validate()) return;

    setSaving(true);
    setSubmitError("");
    try {
      const result = await api.identity.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });

      showToast(t("security.successToast"));
      if (result?.reauthenticationRequired !== false) {
        invalidateSession("PASSWORD_CHANGED");
        navigate("/login", { replace: true });
      } else {
        setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      }
    } catch (error) {
      if (error?.code === "INVALID_CURRENT_PASSWORD") {
        setErrors((current) => ({
          ...current,
          currentPassword: isEn ? "Current password is incorrect." : "Mật khẩu hiện tại không đúng.",
        }));
      }
      setSubmitError(getErrorMessage(error, t("security.errorToast")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="platform-stack">
      <Card>
        <CardHeader
          eyebrow={t("security.title")}
          title={t("security.title")}
          subtitle={t("security.subtitle")}
        />

        <form className="stack-form" onSubmit={submit} noValidate>
          <FormField
            label={t("security.currentPasswordLabel")}
            htmlFor="security-current-password"
            error={errors.currentPassword}
            required
          >
            <PasswordInput
              id="security-current-password"
              name="currentPassword"
              autoComplete="current-password"
              placeholder={t("security.currentPasswordLabel")}
              value={form.currentPassword}
              onChange={update}
              invalid={Boolean(errors.currentPassword)}
            />
          </FormField>

          <div className="form-grid form-grid--two">
            <FormField
              label={t("security.newPasswordLabel")}
              htmlFor="security-new-password"
              error={errors.newPassword}
              hint={t("security.errNewLength")}
              required
            >
              <PasswordInput
                id="security-new-password"
                name="newPassword"
                autoComplete="new-password"
                placeholder={t("security.newPasswordLabel")}
                value={form.newPassword}
                onChange={update}
                invalid={Boolean(errors.newPassword)}
              />
            </FormField>

            <FormField
              label={t("security.confirmPasswordLabel")}
              htmlFor="security-confirm-password"
              error={errors.confirmPassword}
              required
            >
              <PasswordInput
                id="security-confirm-password"
                name="confirmPassword"
                autoComplete="new-password"
                placeholder={t("security.confirmPasswordLabel")}
                value={form.confirmPassword}
                onChange={update}
                invalid={Boolean(errors.confirmPassword)}
              />
            </FormField>
          </div>

          <div className="password-strength" aria-live="polite">
            <div className={`password-strength__bars password-strength__bars--${strength.score}`}>
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="password-strength__meta">
              <span><strong>{strength.label}</strong></span>
            </div>
            <small style={{ color: "var(--cs-text-secondary)", fontSize: "0.75rem" }}>
              {strength.hint}
            </small>
          </div>

          {submitError && (
            <div className="form-alert form-alert--error" role="alert">
              <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <AlertTriangle size={16} aria-hidden="true" /> {t("security.errorToast")}
              </strong>
              <span>{submitError}</span>
            </div>
          )}

          <div className="ui-card__footer" style={{ borderTop: "1px solid var(--cs-border-subtle)", paddingTop: 16 }}>
            <Button
              type="submit"
              variant="primary"
              loading={saving}
              disabled={saving}
              leftIcon={<KeyRound size={16} />}
            >
              {saving ? t("security.submitting") : t("security.submit")}
            </Button>
          </div>
        </form>
      </Card>

      <Card surface="ivory">
        <CardBody>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <ShieldCheck size={20} style={{ color: "var(--cs-navy-800)", flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div style={{ display: "grid", gap: 4 }}>
              <strong style={{ fontSize: "0.9rem", color: "var(--cs-navy-950)" }}>
                {isEn ? "Cross-service Session Revocation" : "Cơ chế thu hồi phiên đăng nhập"}
              </strong>
              <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--cs-text-secondary)", lineHeight: 1.55 }}>
                {isEn
                  ? "Changing your password or locking an account increments session_version and immediately revokes active sessions across Identity, Booking, and Notification services."
                  : "Sau khi đổi mật khẩu hoặc khóa tài khoản, session_version sẽ tăng và vô hiệu hóa phiên đăng nhập ngay lập tức trên Identity, Booking và Notification (HTTP & WebSocket)."}
              </p>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
