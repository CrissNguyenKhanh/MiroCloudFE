import { useState } from "react";
import { Globe2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { changeAppLanguage, normalizeLanguage } from "../../i18n";

export default function LanguageSwitcher({ compact = false, light = false, className = "" }) {
  const { i18n, t } = useTranslation("common");
  let auth = null;
  try {
    auth = useAuth();
  } catch {
    auth = null;
  }
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  const currentLang = normalizeLanguage(i18n.resolvedLanguage || i18n.language);

  const handleSelect = async (nextLang) => {
    const normalized = normalizeLanguage(nextLang);
    if (normalized === currentLang || saving) return;

    await changeAppLanguage(normalized, { persist: true });

    if (auth?.isAuthenticated) {
      setSaving(true);
      try {
        const updated = await api.identity.updateMe({
          preferredLanguage: normalized,
        });
        auth.updateUser?.(updated);
      } catch {
        showToast(t("language.syncErrorToast"), "info");
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div
      className={`lang-switcher${compact ? " lang-switcher--compact" : ""}${light ? " lang-switcher--light" : ""}${className ? ` ${className}` : ""}`}
      role="group"
      aria-label={t("language.switcherAria")}
      data-testid="language-switcher"
    >
      <Globe2 size={14} className="lang-switcher__icon" aria-hidden="true" />
      <button
        type="button"
        data-lang="vi"
        aria-pressed={currentLang === "vi"}
        className={`lang-switcher__btn${currentLang === "vi" ? " lang-switcher__btn--active" : ""}`}
        onClick={() => handleSelect("vi")}
        disabled={saving}
      >
        {t("language.viShort")}
      </button>
      <button
        type="button"
        data-lang="en"
        aria-pressed={currentLang === "en"}
        className={`lang-switcher__btn${currentLang === "en" ? " lang-switcher__btn--active" : ""}`}
        onClick={() => handleSelect("en")}
        disabled={saving}
      >
        {t("language.enShort")}
      </button>
    </div>
  );
}
