import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { ErrorState, LoadingState } from "../components/common/States";
import {
  resolvePostLoginDestination,
  ROLES,
} from "../shared/auth/rbac";

function SessionRestoreError({ message, onRetry }) {
  return (
    <div className="page-state-wrap">
      <ErrorState
        title="Chưa thể xác minh phiên đăng nhập"
        message={message}
        onRetry={onRetry}
      />
    </div>
  );
}

function SessionRestoreLoading() {
  return (
    <div className="page-state-wrap">
      <LoadingState label="Đang khôi phục phiên đăng nhập…" />
    </div>
  );
}

function LogoutHomeRedirect() {
  return <Navigate to="/" replace />;
}

function LoginRedirect() {
  const location = useLocation();
  const { justLoggedOut } = useAuth();
  if (justLoggedOut) {
    return <LogoutHomeRedirect />;
  }
  return (
    <Navigate
      to="/login"
      replace
      state={{ from: `${location.pathname}${location.search}` }}
    />
  );
}

export function ProtectedRoute({ children }) {
  const { isAuthenticated, isInitializing, restoreError, retrySession } = useAuth();
  if (isInitializing) return <SessionRestoreLoading />;
  if (restoreError) {
    return <SessionRestoreError message={restoreError} onRetry={retrySession} />;
  }
  if (!isAuthenticated) return <LoginRedirect />;
  return children;
}

export function GuestRoute({ children }) {
  const { isAuthenticated, isInitializing, role } = useAuth();
  const location = useLocation();
  if (isInitializing) return <SessionRestoreLoading />;
  if (isAuthenticated) {
    const destination = resolvePostLoginDestination(role, location.state?.from);
    return <Navigate to={destination} replace />;
  }
  return children;
}

export function RoleRoute({ allowedRoles = [], children }) {
  const { isAuthenticated, isInitializing, restoreError, retrySession, hasRole } = useAuth();
  if (isInitializing) return <SessionRestoreLoading />;
  if (restoreError) {
    return <SessionRestoreError message={restoreError} onRetry={retrySession} />;
  }
  if (!isAuthenticated) return <LoginRedirect />;
  if (!hasRole(allowedRoles)) return <Navigate to="/forbidden" replace />;
  return children;
}

export function PermissionRoute({ permission, permissions = [], requireAll = false, children }) {
  const { isAuthenticated, isInitializing, restoreError, retrySession, hasPermission } = useAuth();
  if (isInitializing) return <SessionRestoreLoading />;
  if (restoreError) {
    return <SessionRestoreError message={restoreError} onRetry={retrySession} />;
  }
  if (!isAuthenticated) return <LoginRedirect />;

  const requiredList = permission ? [permission, ...permissions] : permissions;
  const allowed = requiredList.length === 0
    ? false
    : requireAll
      ? requiredList.every((item) => hasPermission(item))
      : requiredList.some((item) => hasPermission(item));

  if (!allowed) return <Navigate to="/forbidden" replace />;
  return children;
}

export function AdminRoute({ children }) {
  return <RoleRoute allowedRoles={[ROLES.ADMIN]}>{children}</RoleRoute>;
}

export function OperationsRoute({ children }) {
  const { isAuthenticated, isOperationsStaff, isInitializing, restoreError, retrySession } = useAuth();
  if (isInitializing) return <SessionRestoreLoading />;
  if (restoreError) {
    return <SessionRestoreError message={restoreError} onRetry={retrySession} />;
  }
  if (!isAuthenticated) return <LoginRedirect />;
  if (!isOperationsStaff) return <Navigate to="/forbidden" replace />;
  return children;
}
