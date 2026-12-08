import { toApiRole } from "../../shared/auth/rbac";
import { setApiSession } from "../session";
import {
  asCollection,
  encodeId,
  fromApi,
  normalizeAdminSetting,
  normalizeAuditLog,
  normalizeAuth,
  normalizeDashboardStats,
  normalizeUser,
  toApi,
} from "./mapping";

function registrationPayload(payload = {}) {
  return {
    email: payload.email,
    password: payload.password,
    fullName: payload.fullName ?? payload.name,
  };
}

function setDefined(target, key, value) {
  if (value !== undefined) target[key] = value;
}

function nullableTrimmed(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === "" ? null : trimmed;
}

function pickDefined(obj, primary, secondary) {
  if (obj[primary] !== undefined) return obj[primary];
  return obj[secondary];
}

function profilePatchBody(patch = {}) {
  const body = {};
  const fullName = pickDefined(patch, "fullName", "full_name");
  if (fullName !== undefined) {
    body.full_name = String(fullName).trim();
  }
  if (patch.phone !== undefined) {
    body.phone = nullableTrimmed(patch.phone);
  }
  const avatarUrl = pickDefined(patch, "avatarUrl", "avatar_url");
  if (avatarUrl !== undefined) {
    body.avatar_url = nullableTrimmed(avatarUrl);
  }
  const preferredLanguage = pickDefined(
    patch,
    "preferredLanguage",
    "preferred_language",
  );
  if (preferredLanguage !== undefined) {
    body.preferred_language = preferredLanguage;
  }
  return body;
}

function adminUsersQuery(filters = {}) {
  const query = {};
  const q = filters.q ?? filters.search ?? filters.query;
  if (typeof q === "string" && q.trim()) query.q = q.trim();
  if (filters.role && filters.role !== "all") {
    const apiRole = toApiRole(filters.role);
    if (apiRole) query.role = apiRole;
  }
  if (filters.status && filters.status !== "all") {
    query.status = String(filters.status).trim().toUpperCase();
  }
  setDefined(query, "sort", filters.sort);
  setDefined(query, "page", filters.page);
  setDefined(query, "limit", filters.limit);
  return query;
}

function staffCreateBody(payload = {}) {
  const body = {
    email: String(payload.email ?? "").trim().toLowerCase(),
    password: payload.password,
    full_name: String(payload.fullName ?? payload.full_name ?? "").trim(),
    role: toApiRole(payload.role),
    preferred_language:
      payload.preferredLanguage ?? payload.preferred_language ?? "vi",
  };
  const phone = nullableTrimmed(payload.phone);
  if (phone !== undefined && phone !== null) {
    body.phone = phone;
  }
  return body;
}

function staffUpdateBody(patch = {}) {
  const body = {};
  if (patch.fullName !== undefined || patch.full_name !== undefined) {
    body.full_name = String(patch.fullName ?? patch.full_name).trim();
  }
  if (patch.phone !== undefined) {
    body.phone = nullableTrimmed(patch.phone);
  }
  if (
    patch.preferredLanguage !== undefined ||
    patch.preferred_language !== undefined
  ) {
    body.preferred_language = patch.preferredLanguage ?? patch.preferred_language;
  }
  if (patch.role !== undefined) {
    body.role = toApiRole(patch.role);
  }
  if (patch.status !== undefined) {
    body.status = String(patch.status).trim().toUpperCase();
  }
  return body;
}

function auditLogsQuery(filters = {}) {
  const query = {};
  if (filters.action && filters.action !== "all") {
    query.action = String(filters.action).trim().toUpperCase();
  }
  if (filters.actorId ?? filters.actor_id) {
    query.actor_id = String(filters.actorId ?? filters.actor_id).trim();
  }
  if ((filters.targetType ?? filters.target_type) && (filters.targetType ?? filters.target_type) !== "all") {
    query.target_type = String(filters.targetType ?? filters.target_type).trim();
  }
  if (filters.targetId ?? filters.target_id) {
    query.target_id = String(filters.targetId ?? filters.target_id).trim();
  }
  setDefined(query, "from", filters.from);
  setDefined(query, "to", filters.to);
  setDefined(query, "page", filters.page);
  setDefined(query, "limit", filters.limit);
  return query;
}

const ALLOWED_SETTING_KEYS = new Set([
  "system_name",
  "hotel_name",
  "contact_hotline",
  "contact_email",
  "hotel_address",
  "default_language",
  "timezone",
  "default_check_in_time",
  "default_check_out_time",
  "support_hours",
  "public_policies",
]);

function adminSettingsPatchBody(updates = {}) {
  const snake = toApi(updates);
  const body = {};
  for (const [key, value] of Object.entries(snake ?? {})) {
    if (ALLOWED_SETTING_KEYS.has(key) && value !== undefined) {
      if (key === "public_policies" && value && typeof value === "object") {
        const policies = {};
        if (value.cancellation_notice_hours !== undefined && value.cancellation_notice_hours !== "") {
          policies.cancellation_notice_hours = Number(value.cancellation_notice_hours);
        }
        if (value.currency !== undefined) policies.currency = value.currency;
        if (value.check_in_note !== undefined) policies.check_in_note = value.check_in_note;
        body.public_policies = policies;
      } else {
        body[key] = value;
      }
    }
  }
  return body;
}

export function createIdentityHttpApi(request) {
  async function hydrateUser(session) {
    if (!session.accessToken || session.user) return session;

    // The current identity service returns only the token from login. Store it
    // before requesting /users/me so createHttpClient can attach the bearer token.
    setApiSession(session);
    const user = normalizeUser(await request("/api/v1/users/me"));
    return { ...session, user };
  }

  async function authenticate(path, payload) {
    const response = await request(path, {
      method: "POST",
      body: toApi(payload),
    });
    const session = await hydrateUser(normalizeAuth(response));
    setApiSession(session);
    return session;
  }

  return {
    async me() {
      return normalizeUser(await request("/api/v1/users/me"));
    },

    async updateMe(patch) {
      return normalizeUser(
        await request("/api/v1/users/me", {
          method: "PATCH",
          body: profilePatchBody(patch),
        }),
      );
    },

    async changePassword(payload = {}) {
      const response = await request("/api/v1/users/me/password", {
        method: "PATCH",
        body: {
          current_password: payload.currentPassword ?? payload.current_password,
          new_password: payload.newPassword ?? payload.new_password,
        },
      });
      return fromApi(response);
    },

    async forgotPassword(payload = {}) {
      const email =
        typeof payload === "string" ? payload : payload.email;
      const response = await request("/api/v1/auth/forgot-password", {
        method: "POST",
        skipAuth: true,
        skipUnauthorizedHandler: true,
        body: {
          email: String(email ?? "").trim().toLowerCase(),
        },
      });
      return fromApi(response);
    },

    async resetPassword(payload = {}) {
      const response = await request("/api/v1/auth/reset-password", {
        method: "POST",
        skipAuth: true,
        skipUnauthorizedHandler: true,
        body: {
          token: String(payload.token ?? "").trim(),
          new_password: payload.newPassword ?? payload.new_password,
        },
      });
      return fromApi(response);
    },

    async uploadAvatar(file) {
      const formData = new FormData();
      formData.append("file", file);
      return normalizeUser(
        await request("/api/v1/users/me/avatar", {
          method: "POST",
          body: formData,
        }),
      );
    },

    async removeAvatar() {
      return normalizeUser(
        await request("/api/v1/users/me/avatar", {
          method: "DELETE",
        }),
      );
    },

    login(payload) {
      return authenticate("/api/v1/auth/login", payload);
    },

    async getGoogleStatus() {
      const response = await request("/api/v1/auth/google/status", {
        skipAuth: true,
        skipUnauthorizedHandler: true,
      });
      const mapped = fromApi(response);
      return {
        enabled: Boolean(mapped?.enabled),
        mode: mapped?.mode ?? null,
        clientId: mapped?.clientId ?? null,
      };
    },

    async getGoogleAuthUrl(options = {}) {
      const query = {};
      if (options.redirectTo) query.redirect_to = String(options.redirectTo);
      if (options.mode) query.mode = String(options.mode);
      if (options.clientNonce) query.client_nonce = String(options.clientNonce);
      const response = await request("/api/v1/auth/google/url", {
        ...(Object.keys(query).length ? { query } : {}),
        skipAuth: true,
        skipUnauthorizedHandler: true,
      });
      return fromApi(response);
    },

    async completeGoogleCallback(payload = {}) {
      const response = await request("/api/v1/auth/google/callback", {
        method: "POST",
        skipAuth: true,
        skipUnauthorizedHandler: true,
        body: {
          code: String(payload.code ?? "").trim(),
          state: String(payload.state ?? "").trim(),
          ...(payload.clientNonce ? { client_nonce: String(payload.clientNonce) } : {}),
        },
      });
      const mapped = fromApi(response);
      const session = await hydrateUser(normalizeAuth(response));
      setApiSession(session);
      return {
        ...session,
        isNewUser: Boolean(mapped?.isNewUser),
        redirectTo: mapped?.redirectTo ?? null,
      };
    },

    async loginWithGoogleCredential(payload = {}) {
      const response = await request("/api/v1/auth/google", {
        method: "POST",
        skipAuth: true,
        skipUnauthorizedHandler: true,
        body: {
          credential: String(payload.credential ?? "").trim(),
          ...(payload.redirectTo ? { redirect_to: String(payload.redirectTo) } : {}),
        },
      });
      const mapped = fromApi(response);
      const session = await hydrateUser(normalizeAuth(response));
      setApiSession(session);
      return {
        ...session,
        isNewUser: Boolean(mapped?.isNewUser),
        redirectTo: mapped?.redirectTo ?? null,
      };
    },

    async register(payload) {
      const response = await request("/api/v1/auth/register", {
        method: "POST",
        // The verified identity schema is strict. Keep mock-only profile fields
        // such as phone out of the real request until the backend adds them.
        body: toApi(registrationPayload(payload)),
      });
      const session = normalizeAuth(response);

      // The current backend deliberately returns the created user, not a
      // token. Do not chain an implicit login: if that second request failed,
      // callers could incorrectly retry registration even though it committed.
      if (!session.accessToken) {
        return {
          accessToken: null,
          user: session.user ?? normalizeUser(response),
          registrationSucceeded: true,
          requiresLogin: true,
        };
      }

      const hydratedSession = await hydrateUser(session);
      setApiSession(hydratedSession);
      return {
        ...hydratedSession,
        registrationSucceeded: true,
        requiresLogin: false,
      };
    },

    async adminListUsers(filters = {}, options = {}) {
      const query = adminUsersQuery(filters);
      const response = await request("/api/v1/admin/users", {
        ...(Object.keys(query).length ? { query } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
      });
      const collection = asCollection(response, ["users"]);
      return { ...collection, data: collection.data.map(normalizeUser) };
    },

    async adminGetUser(id) {
      return normalizeUser(await request(`/api/v1/admin/users/${encodeId(id)}`));
    },

    async updateUserStatus(id, status) {
      const value = typeof status === "object" ? status?.status : status;
      return normalizeUser(
        await request(`/api/v1/admin/users/${encodeId(id)}/status`, {
          method: "PATCH",
          body: { status: typeof value === "string" ? value.toUpperCase() : value },
        }),
      );
    },

    async updateUserRole(id, role) {
      const apiRole = toApiRole(
        typeof role === "object" ? role?.role : role,
      );
      return normalizeUser(
        await request(`/api/v1/admin/users/${encodeId(id)}/role`, {
          method: "PATCH",
          body: { role: apiRole },
        }),
      );
    },

    async createStaff(payload) {
      return normalizeUser(
        await request("/api/v1/admin/staff", {
          method: "POST",
          body: staffCreateBody(payload),
        }),
      );
    },

    async updateStaff(id, patch) {
      return normalizeUser(
        await request(`/api/v1/admin/staff/${encodeId(id)}`, {
          method: "PATCH",
          body: staffUpdateBody(patch),
        }),
      );
    },

    async getDashboard(filters = {}) {
      const query = {};
      if (filters.days !== undefined) query.days = filters.days;
      const response = await request("/api/v1/admin/dashboard", {
        ...(Object.keys(query).length ? { query } : {}),
      });
      return normalizeDashboardStats(response);
    },

    async listAuditLogs(filters = {}, options = {}) {
      const query = auditLogsQuery(filters);
      const response = await request("/api/v1/admin/audit-logs", {
        ...(Object.keys(query).length ? { query } : {}),
        ...(options.signal ? { signal: options.signal } : {}),
      });
      const collection = asCollection(response, ["logs", "auditLogs"]);
      return { ...collection, data: collection.data.map(normalizeAuditLog) };
    },

    async getPublicSettings() {
      const response = await request("/api/v1/settings/public", {
        skipAuth: true,
        skipUnauthorizedHandler: true,
      });
      return fromApi(response);
    },

    async listAdminSettings() {
      const collection = asCollection(await request("/api/v1/admin/settings"), [
        "settings",
      ]);
      return {
        ...collection,
        data: collection.data.map(normalizeAdminSetting),
      };
    },

    async updateAdminSettings(updates) {
      const response = await request("/api/v1/admin/settings", {
        method: "PATCH",
        body: adminSettingsPatchBody(updates),
      });
      const collection = asCollection(response, ["settings"]);
      return {
        ...collection,
        data: collection.data.map(normalizeAdminSetting),
      };
    },
  };
}
