import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import suitePhoto from "../assets/rooms/cloudstay-suite.jpg";
import { isMockMode } from "../api";
import { getErrorMessage } from "../api/errors";
import GoogleAuthButton from "../components/auth/GoogleAuthButton";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { resolvePostLoginDestination } from "../shared/auth/rbac";
import { Button, FormField, Input, PasswordInput } from "../shared/ui";

const primaryDemoAccounts = {
  guest: { email: "guest@cloudstay.vn", password: "Guest123!" },
  admin: { email: "admin@cloudstay.vn", password: "Admin123!" },
};

const staffDemoAccounts = [
  { key: "manager", label: "Manager", email: "manager@cloudstay.vn", password: "Manager123!" },
  { key: "receptionist", label: "Lễ tân", email: "receptionist@cloudstay.vn", password: "Reception123!" },
  { key: "housekeeping", label: "Buồng phòng", email: "housekeeping@cloudstay.vn", password: "House123!" },
  { key: "support", label: "Hỗ trợ", email: "support@cloudstay.vn", password: "Support123!" },
];

export default function LoginPage() {
  const { t } = useTranslation("auth");
  const location = useLocation();
  const [form, setForm] = useState({
    email: location.state?.registeredEmail ?? "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [submittingFromPage, setSubmittingFromPage] = useState(false);
  const {
    login,
    role,
    isAuthenticated,
    isAuthenticating,
    sessionNotice,
    clearSessionNotice,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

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
    setErrorCode("");
  };

  const fillDemo = (credentials) => {
    setForm({ email: credentials.email, password: credentials.password });
    setErrors({});
    setSubmitError("");
    setErrorCode("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (isAuthenticating || submittingFromPage) return;

    const nextErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      nextErrors.email = t("login.errorEmail");
    }
    if (!form.password) {
      nextErrors.password = t("login.errorPassword");
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmittingFromPage(true);
    clearSessionNotice();
    try {
      const user = await login({
        email: form.email.trim(),
        password: form.password,
      });
      showToast(t("login.welcomeToast", { name: user.fullName }));
      const destination = resolvePostLoginDestination(user.role, location.state?.from);
      navigate(destination, { replace: true });
    } catch (error) {
      setErrorCode(error?.code ?? "");
      setSubmitError(getErrorMessage(error, t("login.errorTitle")));
      setSubmittingFromPage(false);
    }
  };

  const isLocked = errorCode === "ACCOUNT_LOCKED";
  const isRateLimited = errorCode === "RATE_LIMITED";

  return (
    <div className="auth-split">
      <div className="auth-split__media" aria-hidden="true">
        <div className="auth-split__brand">
          <span className="eyebrow eyebrow--light">CloudStay Hospitality</span>
          <p>
            Trải nghiệm lưu trú thanh lịch, quản lý đặt phòng minh bạch và nền tảng vận hành đồng bộ.
          </p>
        </div>

        <div className="auth-split__photo">
          <img src={suitePhoto} alt="" />
        </div>

        <div className="auth-split__quote">
          <span className="eyebrow eyebrow--light">CloudStay</span>
          <blockquote>“Bình yên bắt đầu từ một nơi khiến ta thấy mình thuộc về.”</blockquote>
        </div>
      </div>

      <div className="auth-split__form-wrap">
        <section className="auth-panel" aria-labelledby="login-title">
          <div className="auth-panel__header">
            <span className="auth-panel__icon" aria-hidden="true">
              <KeyRound size={20} />
            </span>
            <span className="eyebrow">{t("login.eyebrow")}</span>
            <h1 id="login-title">{t("login.title")}</h1>
            <p>{t("login.subtitle")}</p>
          </div>

          {isMockMode && (
            <div className="auth-demo-box">
              <div className="auth-demo-box__title">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>Tài khoản demo (Mock Mode)</span>
              </div>
              <div className="auth-demo-box__grid">
                <button
                  type="button"
                  className="auth-demo-chip"
                  onClick={() => fillDemo(primaryDemoAccounts.guest)}
                >
                  <UserRound size={15} aria-hidden="true" /> Dùng tài khoản khách
                </button>
                <button
                  type="button"
                  className="auth-demo-chip"
                  onClick={() => fillDemo(primaryDemoAccounts.admin)}
                >
                  <ShieldCheck size={15} aria-hidden="true" /> Dùng tài khoản admin
                </button>
              </div>
              <div className="auth-demo-box__roles">
                {staffDemoAccounts.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className="auth-demo-chip"
                    onClick={() => fillDemo(item)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {sessionNotice && (
            <div className="inline-notice inline-notice--warning" role="status">
              {sessionNotice}
            </div>
          )}

          {location.state?.registrationSucceeded && (
            <div className="inline-notice inline-notice--success" role="status">
              Tài khoản đã được tạo thành công. Hãy đăng nhập bằng email bên dưới.
            </div>
          )}

          {location.state?.passwordResetSucceeded && (
            <div className="inline-notice inline-notice--success" role="status">
              Mật khẩu đã được đặt lại thành công. Vui lòng đăng nhập bằng mật khẩu mới.
            </div>
          )}

          <form className="stack-form" onSubmit={submit} noValidate>
            <FormField label={t("login.emailLabel")} htmlFor="login-email" error={errors.email} required>
              <Input
                id="login-email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder={t("login.emailPlaceholder")}
                value={form.email}
                onChange={update}
                invalid={Boolean(errors.email)}
              />
            </FormField>

            <FormField label={t("login.passwordLabel")} htmlFor="login-password" error={errors.password} required>
              <PasswordInput
                id="login-password"
                name="password"
                autoComplete="current-password"
                placeholder={t("login.passwordLabel")}
                value={form.password}
                onChange={update}
                invalid={Boolean(errors.password)}
              />
            </FormField>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: -4 }}>
              <Link className="text-link" style={{ fontSize: "0.84rem" }} to="/forgot-password">
                {t("login.forgotLink")}
              </Link>
            </div>

            {submitError && (
              <div className="form-alert form-alert--error" role="alert">
                <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  {isLocked ? (
                    <><LockKeyhole size={16} aria-hidden="true" /> {t("login.errorTitle")}</>
                  ) : isRateLimited ? (
                    <><AlertTriangle size={16} aria-hidden="true" /> {t("login.errorTitle")}</>
                  ) : (
                    <><AlertTriangle size={16} aria-hidden="true" /> {t("login.errorTitle")}</>
                  )}
                </strong>
                <span>{submitError}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={isAuthenticating || submittingFromPage}
              rightIcon={<ArrowRight size={17} aria-hidden="true" />}
            >
              {isAuthenticating || submittingFromPage ? t("login.submitting") : t("login.submit")}
            </Button>
          </form>

          <GoogleAuthButton
            mode="login"
            redirectTo={location.state?.from}
            disabled={isAuthenticating || submittingFromPage}
          />

          <p className="auth-card__switch">
            {t("login.noAccount")}{" "}
            <Link to="/register" state={location.state}>
              {t("login.registerLink")}
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
