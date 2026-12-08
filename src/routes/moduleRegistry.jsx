import SupportPortalPage from "../features/platform/support/SupportPortalPage";
import { ROLES } from "../shared/auth/rbac";

/**
 * Extensible Staff & Domain Portal Registry.
 * Hotel Operations (/operations/*) is mounted directly in App.jsx via OperationsLayout.
 * Support Desk (/support) remains mounted here under DashboardLayout.
 */
export const STAFF_PORTAL_ROUTES = [
  {
    path: "/support",
    allowedRoles: [ROLES.SUPPORT, ROLES.MANAGER, ROLES.ADMIN],
    element: <SupportPortalPage />,
  },
];
