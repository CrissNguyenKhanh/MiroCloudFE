import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Sparkles } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import riverPhoto from "../assets/rooms/executive-river.jpg";
import { isMockMode } from "../api";
import { getErrorMessage } from "../api/errors";
import GoogleAuthButton from "../components/auth/GoogleAuthButton";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { resolvePostLoginDestination } from "../shared/auth/rbac";
import { evaluatePasswordStrength } from "../features/platform/auth/passwordUtils";
import { Button, FormField, Input, PasswordInput } from "../shared/ui";

export default function RegisterPage() {
  const { t } = useTranslation("auth");
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submittingFromPage, setSubmittingFromPage] = useState(false);
  const { register, role, isAuthenticated, isAuthenticating } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const strength = useMemo(() => evaluatePasswordStrength(form.password), [form.password]);

  if (isAuthenticated && !submittingFromPage) {
    return (
      <Navigate
        to={resolvePostLoginDestination(role, location.state?.from)}
        replace
      />
    );
  }

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setSubmitError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (isAuthenticating || submittingFromPage) return;

    const nextErrors = {};
    const trimmedName = form.fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      nextErrors.fullName = t("register.errorName");
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      nextErrors.email = t("register.errorEmail");
    }
    if (form.password.length < 8 || form.password.length > 72) {
      nextErrors.password = t("register.errorPassword");
    }
    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = t("register.errorConfirm");
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmittingFromPage(true);
    try {
      const result = await register({
        fullName: trimmedName,
        email: form.email.trim(),
        password: form.password,
        ...(isMockMode && form.phone.trim() ? { phone: form.phone.trim() } : {}),
      });
      if (result?.requiresLogin) {
        showToast(t("register.successRequireLogin"));
        navigate("/login", {
          replace: true,
          state: {
            ...location.state,
            registeredEmail: form.email.trim(),
            registrationSucceeded: true,
          },
        });
      } else {
        showToast(t("register.successLoginToast"));
        navigate(location.state?.from || "/", { replace: true });
      }
    } catch (error) {
      setSubmitError(getErrorMessage(error, t("register.errorTitle")));
      setSubmittingFromPage(false);
    }
  };

  return (
    <div className="auth-split">
      <div className="auth-split__media" aria-hidden="true">
        <div className="auth-split__brand">
          <span className="eyebrow eyebrow--light">CloudStay Membership</span>
          <p>
            Đăng ký tài khoản khách hàng để đặt phòng nhanh, theo dõi kỳ nghỉ và nhận thông báo theo thời gian thực.
          </p>
        </div>

        <div className="auth-split__photo">
          <img src={riverPhoto} alt="" />
        </div>

        <div className="auth-split__quote">
          <span className="eyebrow eyebrow--light">Bắt đầu hành trình</span>
          <blockquote>“Những ngày đáng nhớ thường bắt đầu bằng một lựa chọn rất nhỏ.”</blockquote>
        </div>
      </div>

      <div className="auth-split__form-wrap">
        <section className="auth-panel" aria-labelledby="register-title">
          <div className="auth-panel__header">
            <span className="auth-panel__icon" aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <span className="eyebrow">{t("register.eyebrow")}</span>
            <h1 id="register-title">{t("register.title")}</h1>
            <p>{t("register.subtitle")}</p>
          </div>

          <form className="stack-form" onSubmit={submit} noValidate>
            <FormField label={t("register.nameLabel")} htmlFor="register-name" error={errors.fullName} required>
              <Input
                id="register-name"
                name="fullName"
                autoComplete="name"
                placeholder={t("register.namePlaceholder")}
                value={form.fullName}
                onChange={update}
                invalid={Boolean(errors.fullName)}
              />
            </FormField>

            <div className={`form-grid${isMockMode ? " form-grid--two" : ""}`}>
              <FormField label={t("register.emailLabel")} htmlFor="register-email" error={errors.email} required>
                <Input
                  id="register-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder={t("register.emailPlaceholder")}
                  value={form.email}
                  onChange={update}
                  invalid={Boolean(errors.email)}
                />
              </FormField>

              {isMockMode && (
                <FormField label={t("register.phoneLabel")} htmlFor="register-phone">
                  <Input
                    id="register-phone"
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    placeholder={t("register.phonePlaceholder")}
                    value={form.phone}
                    onChange={update}
                  />
                </FormField>
              )}
            </div>

            <div className="form-grid form-grid--two">
              <FormField label={t("register.passwordLabel")} htmlFor="register-password" error={errors.password} required>
                <PasswordInput
                  id="register-password"
                  name="password"
                  autoComplete="new-password"
                  placeholder={t("register.passwordHint")}
                  value={form.password}
                  onChange={update}
                  invalid={Boolean(errors.password)}
                />
              </FormField>

              <FormField label={t("register.confirmPasswordLabel")} htmlFor="register-confirm" error={errors.confirmPassword} required>
                <PasswordInput
                  id="register-confirm"
                  name="confirmPassword"
                  autoComplete="new-password"
                  placeholder={t("register.confirmPasswordLabel")}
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
                <span>Độ mạnh mật khẩu: <strong>{strength.label}</strong></span>
              </div>
              <small style={{ color: "var(--cs-text-secondary)", fontSize: "0.75rem" }}>
                {strength.hint}
              </small>
            </div>

            {submitError && (
              <div className="form-alert form-alert--error" role="alert">
                <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <AlertTriangle size={16} aria-hidden="true" /> {t("register.errorTitle")}
                </strong>
                <span>{submitError}</span>
              </div>
            )}

            <p className="form-legal">
              {t("register.passwordHint")}
            </p>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={isAuthenticating || submittingFromPage}
              rightIcon={<ArrowRight size={17} aria-hidden="true" />}
            >
              {isAuthenticating || submittingFromPage ? t("register.submitting") : t("register.submit")}
            </Button>
          </form>

          <GoogleAuthButton
            mode="register"
            redirectTo={location.state?.from}
            disabled={isAuthenticating || submittingFromPage}
          />

          <p className="auth-card__switch">
            {t("register.hasAccount")}{" "}
            <Link to="/login" state={location.state}>
              {t("register.loginLink")}
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
