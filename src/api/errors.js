import i18n from "../i18n";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "UNKNOWN_ERROR", details, cause } = {}) {
    super(message, { cause });
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getErrorMessage(error, fallback) {
  if (error instanceof ApiError && error.message) {
    if ((i18n.resolvedLanguage || i18n.language || 'vi').startsWith('en') && i18n.exists('commerce:apiErrors.' + error.code)) {
      return i18n.t('commerce:apiErrors.' + error.code);
    }
    return error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback || i18n.t("common:errors.unknown");
}
