import commerceI18n from "../i18n";
import i18n from "../i18n";
import { ApiError } from "./errors";
import { clearApiSession, getApiSession } from "./session";
function buildUrl(baseUrl, path, query) {
  const url = new URL(`${baseUrl}${path}`);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
}
function generateRequestId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
function humanMessage(status, payload) {
  if (typeof payload?.message === "string" && payload.message.trim()) {
    return payload.message;
  }
  if (status === 401) return i18n.t("common:errors.http401");
  if (status === 403) return i18n.t("common:errors.http403");
  if (status === 404) return i18n.t("common:errors.http404");
  if (status === 409) return i18n.t("common:errors.http409");
  if (status === 429) return i18n.t("common:errors.http429");
  if (status >= 500) return i18n.t("common:errors.http500");
  return i18n.t("common:errors.httpDefault");
}
function announceUnauthorized(reason = "SESSION_EXPIRED") {
  clearApiSession();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("cloudstay:unauthorized", {
      detail: {
        reason
      }
    }));
  }
}
export function createHttpClient({
  baseUrl,
  timeoutMs = 30_000
}) {
  return async function request(path, options = {}) {
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw new ApiError(commerceI18n.t("commerce:m9f657bd1d0"), {
        code: "ABORTED",
        status: 0
      });
    }
    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, options.timeoutMs ?? timeoutMs);
    const onCallerAbort = () => controller.abort();
    callerSignal?.addEventListener("abort", onCallerAbort, {
      once: true
    });
    const requestSession = options.anonymous || options.skipAuth ? null : getApiSession();
    const token = requestSession?.accessToken;
    const headers = new Headers(options.headers);
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
    headers.set("Accept", "application/json");
    if (!headers.has("X-Request-Id")) {
      headers.set("X-Request-Id", generateRequestId());
    }
    if (options.body !== undefined && !isFormData) {
      headers.set("Content-Type", "application/json");
    }
    if (options.anonymous || options.skipAuth) headers.delete("Authorization");else if (token) headers.set("Authorization", `Bearer ${token}`);
    try {
      const response = await fetch(buildUrl(baseUrl, path, options.query), {
        method: options.method ?? "GET",
        headers,
        body: options.body === undefined ? undefined : isFormData ? options.body : JSON.stringify(options.body),
        signal: controller.signal
      });
      const contentType = response.headers.get("content-type") ?? "";
      let payload = null;
      const shouldAnnounceUnauthorized = Boolean(requestSession && getApiSession() === requestSession && !options.skipUnauthorizedHandler);
      if (response.status !== 204) {
        if (!contentType.toLowerCase().includes("json")) {
          if (response.status === 401 && shouldAnnounceUnauthorized) {
            announceUnauthorized("HTTP_401");
          }
          if (!response.ok) {
            throw new ApiError(humanMessage(response.status, null), {
              status: response.status,
              code: `HTTP_${response.status}`
            });
          }
          throw new ApiError(i18n.t("common:errors.nonJson"), {
            status: response.status,
            code: "INVALID_RESPONSE"
          });
        }
        try {
          payload = await response.json();
        } catch (cause) {
          if (response.status === 401 && shouldAnnounceUnauthorized) {
            announceUnauthorized("HTTP_401");
          }
          throw new ApiError(i18n.t("common:errors.invalidJson"), {
            status: response.status,
            code: "INVALID_RESPONSE",
            cause
          });
        }
      }
      const errorPayload = payload?.error ?? payload;
      const errorCode = errorPayload?.code ?? `HTTP_${response.status}`;
      if (response.status === 401 && shouldAnnounceUnauthorized) {
        const nonSessionErrors = new Set(["INVALID_CREDENTIALS", "INVALID_CURRENT_PASSWORD"]);
        if (!nonSessionErrors.has(errorCode)) {
          announceUnauthorized(errorCode);
        }
      } else if (response.status === 403 && errorCode === "ACCOUNT_LOCKED" && token && shouldAnnounceUnauthorized) {
        announceUnauthorized("ACCOUNT_LOCKED");
      }
      if (!response.ok) {
        throw new ApiError(humanMessage(response.status, errorPayload), {
          status: response.status,
          code: errorCode,
          details: errorPayload?.details ?? payload
        });
      }

      // Collection endpoints return `{ data, meta }`. Keep that envelope so
      // pagination is not discarded, while retaining the historical unwrapped
      // shape for entity/auth responses (`{ data: entity }`). Extra top-level
      // keys of a collection (e.g. room reviews `summary`) are preserved.
      if (payload !== null && typeof payload === "object" && !Array.isArray(payload) && Object.prototype.hasOwnProperty.call(payload, "data")) {
        if (options.preserveEnvelope) return payload;
        if (Object.prototype.hasOwnProperty.call(payload, "meta")) {
          const {
            data,
            meta,
            ...extra
          } = payload;
          return {
            ...extra,
            data,
            meta
          };
        }
        return payload.data;
      }
      return payload;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error?.name === "AbortError") {
        if (callerSignal?.aborted && !timedOut) {
          throw new ApiError(i18n.t("common:errors.aborted"), {
            code: "ABORTED",
            status: 0,
            cause: error
          });
        }
        throw new ApiError(i18n.t("common:errors.timeout"), {
          code: "TIMEOUT",
          cause: error
        });
      }
      throw new ApiError(i18n.t("common:errors.network"), {
        code: "NETWORK_ERROR",
        cause: error
      });
    } finally {
      clearTimeout(timeout);
      callerSignal?.removeEventListener("abort", onCallerAbort);
    }
  };
}
