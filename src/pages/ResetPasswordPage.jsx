import { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, KeyRound } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import riverPhoto from "../assets/rooms/executive-river.jpg";
import { api } from "../api";
import { getErrorMessage } from "../api/errors";
import { useToast } from "../contexts/ToastContext";
import { evaluatePasswordStrength } from "../features/platform/auth/passwordUtils";
import { Button, FormField, PasswordInput } from "../shared/ui";

export default function ResetPasswordPage() {
  const { t } = useTranslation("auth");
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();
  const [form, setForm] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  const navigate = useNavigate();
  const { showToast } = useToast();
  const strength = useMemo(
    () => evaluatePasswordStrength(form.newPassword),
    [form.newPassword],
  );

  const hasToken = token.length >= 20;

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setSubmitError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting || !hasToken) return;

    const nextErrors = {};
    if (form.newPassword.length < 8 || form.newPassword.length > 72) {
      nextErrors.newPassword = t("reset.errorPassword");
    }
    if (form.confirmPassword !== form.newPassword) {
      nextErrors.confirmPassword = t("reset.errorConfirm");
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    setSubmitError("");
    try {
      await api.identity.resetPassword({
        token,
        newPassword: form.newPassword,
      });
      setCompleted(true);
      showToast(t("reset.toastSuccess"));
    } catch (error) {
      setSubmitError(getErrorMessage(error, t("reset.title")));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <div className="auth-split__media" aria-hidden="true">
        <div className="auth-split__brand">
          <span className="eyebrow eyebrow--light">Password Reset</span>
          <p>
            Thiết lập mật khẩu mới an toàn cho tài khoản của bạn. Toàn bộ phiên đăng nhập cũ trên Identity Service sẽ tự động bị thu hồi.
          </p>
        </div>

        <div className="auth-split__photo">
          <img src={riverPhoto} alt="" />
        </div>

        <div className="auth-split__quote">
          <span className="eyebrow eyebrow--light">CloudStay Hospitality</span>
          <blockquote>“An tâm trong mọi thao tác tài khoản và lưu trú.”</blockquote>
        </div>
      </div>

      <div className="auth-split__form-wrap">
        <section className="auth-panel" aria-labelledby="reset-password-title">
          <div className="auth-panel__header">
            <span className="auth-panel__icon" aria-hidden="true">
              <KeyRound size={20} />
            </span>
            <span className="eyebrow">{t("reset.eyebrow")}</span>
            <h1 id="reset-password-title">{t("reset.title")}</h1>
            <p>{t("reset.subtitle")}</p>
          </div>

          {!hasToken ? (
            <div className="platform-stack" style={{ gap: 16 }}>
              <div className="form-alert form-alert--error" role="alert">
                <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <AlertTriangle size={16} aria-hidden="true" /> {t("reset.invalidLinkTitle")}
                </strong>
                <span>{t("reset.errorToken")}</span>
              </div>
              <Button variant="primary" size="lg" fullWidth to="/forgot-password">
                {t("forgot.submit")}
              </Button>
            </div>
          ) : completed ? (
            <div className="platform-stack" style={{ gap: 16 }}>
              <div className="inline-notice inline-notice--success" role="status">
                <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <CheckCircle2 size={16} aria-hidden="true" /> {t("reset.successTitle")}
                </strong>
                <span>{t("reset.successDesc")}</span>
              </div>
              <Button
                variant="primary"
                size="lg"
                fullWidth
                rightIcon={<ArrowRight size={17} aria-hidden="true" />}
                onClick={() =>
                  navigate("/login", {
                    replace: true,
                    state: { passwordResetSucceeded: true },
                  })
                }
              >
                {t("reset.goToLogin")}
              </Button>
            </div>
          ) : (
            <form className="stack-form" onSubmit={submit} noValidate>
              <FormField
                label={t("reset.newPasswordLabel")}
                htmlFor="reset-new-password"
                error={errors.newPassword}
                required
              >
                <PasswordInput
                  id="reset-new-password"
                  name="newPassword"
                  autoComplete="new-password"
                  placeholder={t("register.passwordHint")}
                  value={form.newPassword}
                  onChange={update}
                  invalid={Boolean(errors.newPassword)}
                />
              </FormField>

              <div className="password-strength" aria-live="polite">
                <div className={`password-strength__bars password-strength__bars--${strength.score}`}>
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <div className="password-strength__meta">
                  <span>{strength.label}</span>
                </div>
                <small style={{ color: "var(--cs-text-secondary)", fontSize: "0.75rem" }}>
                  {strength.hint}
                </small>
              </div>

              <FormField
                label={t("reset.confirmPasswordLabel")}
                htmlFor="reset-confirm-password"
                error={errors.confirmPassword}
                required
              >
                <PasswordInput
                  id="reset-confirm-password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  placeholder={t("reset.confirmPasswordLabel")}
                  value={form.confirmPassword}
                  onChange={update}
                  invalid={Boolean(errors.confirmPassword)}
                />
              </FormField>

              {submitError && (
                <div className="form-alert form-alert--error" role="alert">
                  <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <AlertTriangle size={16} aria-hidden="true" /> {t("reset.title")}
                  </strong>
                  <span>{submitError}</span>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={submitting}
                disabled={submitting}
                rightIcon={<ArrowRight size={17} aria-hidden="true" />}
              >
                {submitting ? t("reset.submitting") : t("reset.submit")}
              </Button>
            </form>
          )}

          <p className="auth-card__switch">
            <Link className="text-link" to="/login">
              <ArrowLeft size={14} aria-hidden="true" /> {t("forgot.backToLogin")}
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
