import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { api, isMockMode } from "../api";
import { ApiError, getErrorMessage } from "../api/errors";
import { clearApiSession, getApiSession, setApiSession } from "../api/session";
import i18n, {
  changeAppLanguage,
  LANGUAGE_STORAGE_KEY,
  normalizeLanguage,
} from "../i18n";
import {
  getPermissionsForRole,
  hasAnyRole,
  hasPermission as checkRolePermission,
  isAdminRole,
  isStaffRole,
  normalizeRole,
  ROLES,
} from "../shared/auth/rbac";

const AuthContext = createContext(null);
const MOCK_SESSION_KEY = "cloudstay.mock-session.v1";
const OPERATIONS_ROLES = ["RECEPTIONIST", "HOUSEKEEPING", "MANAGER", "ADMIN"];
const roleOf = (user) => String(user?.role ?? "").toUpperCase();

function normalizeSessionUser(rawUser) {
  if (!rawUser || typeof rawUser !== "object") return null;
  const normalizedRole = normalizeRole(rawUser.role);
  if (!normalizedRole) return null;
  const normalizedStatus =
    typeof rawUser.status === "string" ? rawUser.status.toLowerCase() : "active";
  if (normalizedStatus === "locked") return null;
  return {
    ...rawUser,
    role: normalizedRole,
    status: normalizedStatus,
    preferredLanguage: rawUser.preferredLanguage ?? "vi",
  };
}

function readSavedMockUser() {
  if (!isMockMode) return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(MOCK_SESSION_KEY));
    const normalized = normalizeSessionUser(parsed);
    if (parsed && !normalized) {
      localStorage.removeItem(MOCK_SESSION_KEY);
    }
    return normalized;
  } catch {
    try {
      localStorage.removeItem(MOCK_SESSION_KEY);
    } catch {
      // Ignore storage cleanup error.
    }
    return null;
  }
}

function reasonToNotice(reason) {
  if (reason === "SESSION_REVOKED") {
    return i18n.t("auth:session.revoked");
  }
  if (reason === "ACCOUNT_LOCKED") {
    return i18n.t("auth:session.locked");
  }
  if (reason === "PASSWORD_CHANGED") {
    return i18n.t("auth:session.passwordChanged");
  }
  return "";
}

function hasExplicitBrowserLanguage() {
  try {
    return Boolean(window.localStorage?.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return false;
  }
}

function syncLanguageFromUser(normalizedUser, force = false) {
  if (!normalizedUser?.preferredLanguage) return;
  const target = normalizeLanguage(normalizedUser.preferredLanguage);
  const current = normalizeLanguage(i18n.resolvedLanguage || i18n.language);
  if (force) {
    if (target !== current) {
      void changeAppLanguage(target, { persist: true });
    }
  } else if (!hasExplicitBrowserLanguage() && target !== current) {
    void changeAppLanguage(target, { persist: false });
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const savedUser = readSavedMockUser();
    if (savedUser) setApiSession({ user: savedUser });
    return savedUser;
  });
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isInitializing, setIsInitializing] = useState(
    () => !isMockMode && Boolean(getApiSession().accessToken),
  );
  const [restoreError, setRestoreError] = useState("");
  const [sessionNotice, setSessionNotice] = useState("");
  const [justLoggedOut, setJustLoggedOut] = useState(false);
  const restoreRequestRef = useRef(0);

  useEffect(() => {
    if (user && isMockMode) setApiSession({ user });
  }, [user]);

  const saveSession = useCallback((result) => {
    const normalizedUser = normalizeSessionUser(result?.user);
    if (!normalizedUser) {
      clearApiSession();
      throw new ApiError(i18n.t("auth:session.invalidRole"), {
        status: 403,
        code: "INVALID_ROLE",
      });
    }
    const nextSession = { ...result, user: normalizedUser };
    setApiSession(nextSession);
    setUser(normalizedUser);
    syncLanguageFromUser(normalizedUser, false);
    setSessionNotice("");
    setJustLoggedOut(false);
    if (isMockMode) {
      try {
        localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(normalizedUser));
      } catch {
        // Ignore storage write error.
      }
    }
    return normalizedUser;
  }, []);

  const updateUser = useCallback((nextUser) => {
    const normalizedUser = normalizeSessionUser(nextUser);
    if (!normalizedUser) return null;
    const current = getApiSession();
    setApiSession({ accessToken: current.accessToken, user: normalizedUser });
    setUser(normalizedUser);
    if (nextUser?.preferredLanguage) {
      syncLanguageFromUser(normalizedUser, true);
    }
    if (isMockMode) {
      try {
        localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(normalizedUser));
      } catch {
        // Ignore storage write error.
      }
    }
    return normalizedUser;
  }, []);

  const login = useCallback(
    async (credentials) => {
      setIsAuthenticating(true);
      setRestoreError("");
      try {
        return saveSession(await api.identity.login(credentials));
      } finally {
        setIsAuthenticating(false);
      }
    },
    [saveSession],
  );

  const loginWithGoogleCallback = useCallback(
    async (payload) => {
      setIsAuthenticating(true);
      setRestoreError("");
      try {
        const result = await api.identity.completeGoogleCallback(payload);
        const signedInUser = saveSession(result);
        return {
          ...result,
          user: signedInUser,
        };
      } finally {
        setIsAuthenticating(false);
      }
    },
    [saveSession],
  );

  const loginWithGoogleCredential = useCallback(
    async (payload) => {
      setIsAuthenticating(true);
      setRestoreError("");
      try {
        const result = await api.identity.loginWithGoogleCredential(payload);
        const signedInUser = saveSession(result);
        return {
          ...result,
          user: signedInUser,
        };
      } finally {
        setIsAuthenticating(false);
      }
    },
    [saveSession],
  );

  const register = useCallback(
    async (profile) => {
      setIsAuthenticating(true);
      try {
        const result = await api.identity.register(profile);
        if (result?.accessToken && result?.user) {
          return { ...result, user: saveSession(result) };
        }
        return result;
      } finally {
        setIsAuthenticating(false);
      }
    },
    [saveSession],
  );

  const clearSessionState = useCallback((notice = "") => {
    restoreRequestRef.current += 1;
    clearApiSession();
    setUser(null);
    setIsInitializing(false);
    setRestoreError("");
    setSessionNotice(notice);
    try {
      localStorage.removeItem(MOCK_SESSION_KEY);
    } catch {
      // Ignore storage cleanup error.
    }
  }, []);

  const logout = useCallback(() => {
    setJustLoggedOut(true);
    clearSessionState("");
  }, [clearSessionState]);

  const clearJustLoggedOut = useCallback(() => setJustLoggedOut(false), []);

  const invalidateSession = useCallback(
    (reasonOrMessage = "SESSION_REVOKED") => {
      setJustLoggedOut(false);
      const mapped = reasonToNotice(reasonOrMessage);
      clearSessionState(mapped || String(reasonOrMessage || ""));
    },
    [clearSessionState],
  );

  const clearSessionNotice = useCallback(() => setSessionNotice(""), []);

  const restoreSession = useCallback(async () => {
    const requestId = ++restoreRequestRef.current;
    if (isMockMode) {
      setIsInitializing(false);
      return;
    }
    const { accessToken } = getApiSession();
    if (!accessToken) {
      setIsInitializing(false);
      setRestoreError("");
      return;
    }

    setIsInitializing(true);
    setRestoreError("");
    try {
      const rawUser = await api.identity.me();
      if (requestId !== restoreRequestRef.current) return;
      const restoredUser = normalizeSessionUser(rawUser);
      if (!restoredUser) {
        clearApiSession();
        setUser(null);
        setRestoreError("");
        return;
      }
      setApiSession({ accessToken, user: restoredUser });
      setUser(restoredUser);
      syncLanguageFromUser(restoredUser, false);
    } catch (error) {
      if (requestId !== restoreRequestRef.current) return;
      if (error?.status === 401 || error?.status === 403) {
        clearApiSession();
        setUser(null);
        setRestoreError("");
        const notice = reasonToNotice(error?.code);
        if (notice) setSessionNotice(notice);
      } else {
        setRestoreError(getErrorMessage(error, i18n.t("auth:session.verifyError")));
      }
    } finally {
      if (requestId === restoreRequestRef.current) setIsInitializing(false);
    }
  }, []);

  useEffect(() => {
    const handleUnauthorized = (event) => {
      const reason = event?.detail?.reason;
      clearSessionState(reasonToNotice(reason));
    };
    window.addEventListener("cloudstay:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("cloudstay:unauthorized", handleUnauthorized);
  }, [clearSessionState]);

  const role = user ? normalizeRole(user.role) : ROLES.GUEST;
  const permissions = useMemo(
    () => (user ? getPermissionsForRole(role) : getPermissionsForRole(ROLES.GUEST)),
    [role, user],
  );

  const hasPermission = useCallback(
    (permission) => (user ? checkRolePermission(role, permission) : false),
    [role, user],
  );

  const hasRole = useCallback(
    (allowed) => {
      if (!user) return false;
      const list = Array.isArray(allowed) ? allowed : [allowed];
      return hasAnyRole(role, list);
    },
    [role, user],
  );

  const value = useMemo(
    () => ({
      user,
      role,
      permissions,
      hasPermission,
      hasRole,
      isAuthenticated: Boolean(user),
      isAdmin: Boolean(user) && isAdminRole(role),
      isStaff: Boolean(user) && isStaffRole(role),
      isOperationsStaff: Boolean(user) && OPERATIONS_ROLES.includes(roleOf(user)),
      hasAnyRole: (...roles) =>
        Boolean(user) &&
        hasAnyRole(
          role,
          roles.flat(),
        ),
      isAuthenticating,
      isInitializing,
      restoreError,
      sessionNotice,
      clearSessionNotice,
      justLoggedOut,
      clearJustLoggedOut,
      retrySession: restoreSession,
      login,
      loginWithGoogleCallback,
      loginWithGoogleCredential,
      register,
      logout,
      updateUser,
      invalidateSession,
    }),
    [
      clearJustLoggedOut,
      clearSessionNotice,
      hasPermission,
      hasRole,
      invalidateSession,
      isAuthenticating,
      isInitializing,
      justLoggedOut,
      login,
      loginWithGoogleCallback,
      loginWithGoogleCredential,
      logout,
      permissions,
      register,
      restoreError,
      restoreSession,
      role,
      sessionNotice,
      updateUser,
      user,
    ],
  );

  useEffect(() => {
    restoreSession();

    return () => {
      restoreRequestRef.current += 1;
    };
  }, [restoreSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useOptionalAuth() {
  return useContext(AuthContext);
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
