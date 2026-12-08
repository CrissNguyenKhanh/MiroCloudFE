import { useState } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, Mail, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import suitePhoto from "../assets/rooms/cloudstay-suite.jpg";
import { api } from "../api";
import { getErrorMessage } from "../api/errors";
import { Button, FormField, Input } from "../shared/ui";

export default function ForgotPasswordPage() {
  const { t } = useTranslation("auth");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [blockerCode, setBlockerCode] = useState("");
  const [submittedMessage, setSubmittedMessage] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const trimmed = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
      setEmailError(t("forgot.errorEmail"));
      return;
    }

    setEmailError("");
    setSubmitError("");
    setBlockerCode("");
    setSubmitting(true);
    try {
      const result = await api.identity.forgotPassword({ email: trimmed });
      setSubmittedMessage(result?.message || t("forgot.successDesc"));
    } catch (error) {
      setBlockerCode(error?.code ?? "");
      setSubmitError(getErrorMessage(error, t("forgot.title")));
    } finally {
      setSubmitting(false);
    }
  };

  const isEmailUnavailable = blockerCode === "EMAIL_SERVICE_NOT_CONFIGURED";
  const isRateLimited = blockerCode === "RATE_LIMITED";

  return (
    <div className="auth-split">
      <div className="auth-split__media" aria-hidden="true">
        <div className="auth-split__brand">
          <span className="eyebrow eyebrow--light">Account Recovery</span>
          <p>
            Khôi phục quyền truy cập tài khoản CloudStay an toàn bằng liên kết xác thực dùng một lần có giới hạn thời gian.
          </p>
        </div>

        <div className="auth-split__photo">
          <img src={suitePhoto} alt="" />
        </div>

        <div className="auth-split__quote">
          <span className="eyebrow eyebrow--light">CloudStay Security</span>
          <blockquote>
            “Bảo mật tài khoản bắt đầu từ việc giữ cho phiên đăng nhập luôn thuộc về đúng chủ sở hữu.”
          </blockquote>
        </div>
      </div>

      <div className="auth-split__form-wrap">
        <section className="auth-panel" aria-labelledby="forgot-password-title">
          <div className="auth-panel__header">
            <span className="auth-panel__icon" aria-hidden="true">
              <Mail size={20} />
            </span>
            <span className="eyebrow">{t("forgot.eyebrow")}</span>
            <h1 id="forgot-password-title">{t("forgot.title")}</h1>
            <p>{t("forgot.subtitle")}</p>
          </div>

          {submittedMessage ? (
            <div className="platform-stack" style={{ gap: 16 }}>
              <div className="inline-notice inline-notice--success" role="status">
                <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <CheckCircle2 size={16} aria-hidden="true" /> {t("forgot.successTitle")}
                </strong>
                <span>{submittedMessage}</span>
              </div>
              <Button variant="primary" size="lg" fullWidth to="/login">
                {t("forgot.backToLogin")}
              </Button>
            </div>
          ) : (
            <form className="stack-form" onSubmit={submit} noValidate>
              <FormField
                label={t("forgot.emailLabel")}
                htmlFor="forgot-email"
                error={emailError}
                required
              >
                <Input
                  id="forgot-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder={t("login.emailPlaceholder")}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setEmailError("");
                    setSubmitError("");
                    setBlockerCode("");
                  }}
                  invalid={Boolean(emailError)}
                />
              </FormField>

              {submitError && (
                <div
                  className={`form-alert ${isEmailUnavailable ? "form-alert--warning" : "form-alert--error"}`}
                  role="alert"
                >
                  <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <AlertTriangle size={16} aria-hidden="true" />{" "}
                    {isEmailUnavailable
                      ? t("forgot.emailUnavailableTitle")
                      : isRateLimited
                        ? t("forgot.rateLimitedTitle")
                        : t("forgot.genericErrorTitle")}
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
                rightIcon={<Send size={16} aria-hidden="true" />}
              >
                {submitting ? t("forgot.submitting") : t("forgot.submit")}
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
