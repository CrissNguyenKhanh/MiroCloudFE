import commerceVi from "./locales/vi/commerce.json";
import commerceEn from "./locales/en/commerce.json";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import commonVi from "./locales/vi/common.json";
import authVi from "./locales/vi/auth.json";
import accountVi from "./locales/vi/account.json";
import supportVi from "./locales/vi/support.json";
import adminVi from "./locales/vi/admin.json";
import operationsVi from "./locales/vi/operations.json";
import commonEn from "./locales/en/common.json";
import authEn from "./locales/en/auth.json";
import accountEn from "./locales/en/account.json";
import supportEn from "./locales/en/support.json";
import adminEn from "./locales/en/admin.json";
import operationsEn from "./locales/en/operations.json";

export const SUPPORTED_LANGUAGES = ["vi", "en"];
export const DEFAULT_LANGUAGE = "vi";
export const LANGUAGE_STORAGE_KEY = "cloudstay.language.v1";

export function normalizeLanguage(lang) {
  if (typeof lang !== "string") return DEFAULT_LANGUAGE;
  const trimmed = lang.trim().toLowerCase();
  if (trimmed === "en" || trimmed.startsWith("en-")) return "en";
  if (trimmed === "vi" || trimmed.startsWith("vi-")) return "vi";
  return DEFAULT_LANGUAGE;
}

export function getSavedLanguage() {
  if (typeof window === "undefined") return DEFAULT_LANGUAGE;
  try {
    const stored = window.localStorage?.getItem(LANGUAGE_STORAGE_KEY);
    if (stored) return normalizeLanguage(stored);
  } catch {
    // Ignore storage access errors.
  }
  return DEFAULT_LANGUAGE;
}

export function applyDocumentLanguage(lang) {
  const normalized = normalizeLanguage(lang);
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = normalized;
  }
  return normalized;
}

export function persistLanguage(lang) {
  const normalized = normalizeLanguage(lang);
  if (typeof window !== "undefined") {
    try {
      window.localStorage?.setItem(LANGUAGE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage quota / privacy mode errors.
    }
  }
  applyDocumentLanguage(normalized);
  return normalized;
}

export const i18nResources = {
  vi: {
    common: commonVi,
    commerce: commerceVi,
    auth: authVi,
    account: accountVi,
    support: supportVi,
    admin: adminVi,
    operations: operationsVi,
  },
  en: {
    common: commonEn,
    commerce: commerceEn,
    auth: authEn,
    account: accountEn,
    support: supportEn,
    admin: adminEn,
    operations: operationsEn,
  },
};

const initialLanguage = getSavedLanguage();

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: i18nResources,
    lng: initialLanguage,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    defaultNS: "common",
    ns: ["commerce", "common", "auth", "account", "support", "admin", "operations"],
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });
}

applyDocumentLanguage(initialLanguage);

export function getCurrentLanguage() {
  return normalizeLanguage(i18n.resolvedLanguage || i18n.language || initialLanguage);
}

export async function changeAppLanguage(lang, { persist = true } = {}) {
  const normalized = normalizeLanguage(lang);
  if (normalized !== normalizeLanguage(i18n.resolvedLanguage || i18n.language)) {
    await i18n.changeLanguage(normalized);
  }
  if (persist) {
    persistLanguage(normalized);
  } else {
    applyDocumentLanguage(normalized);
  }
  return normalized;
}

export default i18n;
