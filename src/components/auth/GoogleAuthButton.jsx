import { useEffect, useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api, isMockMode } from "../../api";
import { getErrorMessage } from "../../api/errors";

export const GOOGLE_OAUTH_STORAGE_KEY = "cloudstay.google-oauth.v1";

function GoogleLogoIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.03v3.14C3.04 21.14 7.19 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.01c-.25-.73-.39-1.52-.39-2.33s.14-1.6.39-2.33V6.21H1.03A11.99 11.99 0 0 0 0 11.68c0 1.94.46 3.77 1.03 5.47l4-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.04 2.86 1.03 6.85l4 3.14c.98-2.95 3.73-5.24 6.97-5.24Z"
      />
    </svg>
  );
}

function generateNonce() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `g-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export default function GoogleAuthButton({
  mode = "login",
  redirectTo = "/",
  disabled = false,
}) {
  const { t } = useTranslation("auth");
  const [status, setStatus] = useState({
    loading: true,
    enabled: false,
    mode: null,
  });
  const [redirecting, setRedirecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    if (isMockMode || typeof api?.identity?.getGoogleStatus !== "function") {
      setStatus({ loading: false, enabled: false, mode: null });
      return undefined;
    }

    api.identity
      .getGoogleStatus()
      .then((res) => {
        if (!active) return;
        setStatus({
          loading: false,
          enabled: Boolean(res?.enabled),
          mode: res?.mode ?? null,
        });
      })
      .catch(() => {
        if (!active) return;
        setStatus({ loading: false, enabled: false, mode: null });
      });

    return () => {
      active = false;
    };
  }, []);

  const handleClick = async () => {
    if (disabled || redirecting || status.loading || !status.enabled) return;
    setErrorMessage("");
    setRedirecting(true);
    try {
      const clientNonce = generateNonce();
      const targetRedirect =
        typeof redirectTo === "string" && redirectTo.startsWith("/")
          ? redirectTo
          : "/";
      try {
        window.sessionStorage?.setItem(
          GOOGLE_OAUTH_STORAGE_KEY,
          JSON.stringify({ nonce: clientNonce, redirectTo: targetRedirect }),
        );
      } catch {
        // Session storage unavailable; backend signed HMAC state still protects callback.
      }
      const res = await api.identity.getGoogleAuthUrl({
        redirectTo: targetRedirect,
        mode,
        clientNonce,
      });
      if (!res?.url) {
        throw new Error(t("google.callbackFailedTitle"));
      }
      window.location.assign(res.url);
    } catch (error) {
      setRedirecting(false);
      setErrorMessage(getErrorMessage(error, t("google.unavailableHint")));
    }
  };

  const buttonLabel =
    redirecting
      ? t("google.redirecting")
      : mode === "register"
        ? t("google.continueRegister")
        : t("google.continueLogin");

  return (
    <div className="oauth-block" data-testid="google-auth-block">
      <div className="oauth-divider">
        <span>{mode === "register" ? t("register.divider") : t("login.divider")}</span>
      </div>

      <button
        type="button"
        className="oauth-google-btn"
        onClick={handleClick}
        disabled={disabled || redirecting || status.loading || !status.enabled}
        data-testid="google-auth-button"
      >
        <GoogleLogoIcon />
        <span>{buttonLabel}</span>
      </button>

      {!status.loading && !status.enabled && (
        <p className="oauth-hint" role="note">
          <Info size={14} aria-hidden="true" />
          <span>{t("google.unavailableHint")}</span>
        </p>
      )}

      {errorMessage && (
        <div className="form-alert form-alert--error" role="alert" style={{ marginTop: 10 }}>
          <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <AlertTriangle size={15} aria-hidden="true" /> {t("google.callbackFailedTitle")}
          </strong>
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
