import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Chrome } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "../api/errors";
import { GOOGLE_OAUTH_STORAGE_KEY } from "../components/auth/GoogleAuthButton";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { resolvePostLoginDestination } from "../shared/auth/rbac";
import { Button, LoadingState } from "../shared/ui";

export default function GoogleCallbackPage() {
  const { t } = useTranslation("auth");
  const [searchParams] = useSearchParams();
  const { loginWithGoogleCallback } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [errorMessage, setErrorMessage] = useState("");
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const oauthError = searchParams.get("error");
    if (oauthError) {
      if (oauthError === "access_denied") {
        setErrorMessage(t("google.callbackCancelled"));
      } else {
        setErrorMessage(
          searchParams.get("error_description") ||
            t("google.callbackFailedTitle"),
        );
      }
      return;
    }

    const code = (searchParams.get("code") ?? "").trim();
    const state = (searchParams.get("state") ?? "").trim();
    if (!code || !state) {
      setErrorMessage(t("google.callbackMissingParams"));
      return;
    }

    let clientNonce;
    let storedRedirect = "/";
    try {
      const raw = window.sessionStorage?.getItem(GOOGLE_OAUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        clientNonce = parsed?.nonce;
        if (typeof parsed?.redirectTo === "string" && parsed.redirectTo.startsWith("/")) {
          storedRedirect = parsed.redirectTo;
        }
        window.sessionStorage?.removeItem(GOOGLE_OAUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access failures.
    }

    loginWithGoogleCallback({ code, state, clientNonce })
      .then((result) => {
        showToast(t("google.successWelcome"));
        const target = resolvePostLoginDestination(
          result.user?.role,
          result.redirectTo || storedRedirect,
        );
        navigate(target, { replace: true });
      })
      .catch((err) => {
        setErrorMessage(getErrorMessage(err, t("google.callbackFailedTitle")));
      });
  }, [loginWithGoogleCallback, navigate, searchParams, showToast, t]);

  return (
    <div className="page page--soft">
      <div className="container" style={{ maxWidth: 520, paddingBlock: 72 }}>
        <section className="auth-panel" aria-labelledby="google-callback-title">
          <div className="auth-panel__header">
            <span className="auth-panel__icon" aria-hidden="true">
              <Chrome size={20} />
            </span>
            <h1 id="google-callback-title">{t("google.callbackTitle")}</h1>
          </div>

          {!errorMessage ? (
            <LoadingState label={t("google.callbackLoading")} />
          ) : (
            <div className="platform-stack" style={{ gap: 16 }}>
              <div className="form-alert form-alert--error" role="alert">
                <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <AlertTriangle size={16} aria-hidden="true" />{" "}
                  {t("google.callbackFailedTitle")}
                </strong>
                <span>{errorMessage}</span>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Button variant="primary" fullWidth to="/login">
                  <ArrowLeft size={16} aria-hidden="true" /> {t("google.backToLogin")}
                </Button>
                <Link className="text-link" to="/register" style={{ marginInline: "auto" }}>
                  {t("login.registerLink")}
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
