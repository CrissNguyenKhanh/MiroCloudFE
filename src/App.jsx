import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import MainLayout from "./layouts/MainLayout";
import AdminLayout from "./layouts/AdminLayout";
import DashboardLayout from "./shared/layouts/DashboardLayout";
import HomePage from "./pages/HomePage";
import SearchPage from "./pages/SearchPage";
import RoomDetailPage from "./pages/RoomDetailPage";
import LoginPage from "./pages/LoginPage";
import GoogleCallbackPage from "./pages/GoogleCallbackPage";
import RegisterPage from "./pages/RegisterPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import { useOptionalAuth } from "./contexts/AuthContext";
import CheckoutPage from "./pages/CheckoutPage";
import BookingResultPage from "./pages/BookingResultPage";
import BookingDetailPage from "./pages/BookingDetailPage";
import MyBookingsPage from "./pages/MyBookingsPage";
import MyReviewsPage from "./pages/MyReviewsPage";
import ComparePage from "./pages/ComparePage";
import RoomCollectionPage from "./pages/RoomCollectionPage";
import NotificationsPage from "./pages/NotificationsPage";
import AccountLayout from "./features/platform/account/AccountLayout";
import ProfilePage from "./features/platform/account/ProfilePage";
import SecurityPage from "./features/platform/account/SecurityPage";
import CustomerSupportPage from "./features/platform/support/CustomerSupportPage";
import DesignSystemShowcasePage from "./features/platform/dev/DesignSystemShowcasePage";
import HelpCenterPage from "./pages/HelpCenterPage";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminRoomsPage from "./pages/admin/AdminRoomsPage";
import AdminBookingsPage from "./pages/admin/AdminBookingsPage";
import AdminReviewsPage from "./pages/admin/AdminReviewsPage";
import AdminNotificationsPage from "./pages/admin/AdminNotificationsPage";
import AdminUsersPage from "./pages/admin/AdminUsersPage";
import AdminStaffPage from "./pages/admin/AdminStaffPage";
import AdminRolesPage from "./pages/admin/AdminRolesPage";
import AdminAuditLogsPage from "./pages/admin/AdminAuditLogsPage";
import AdminSettingsPage from "./pages/admin/AdminSettingsPage";
import AdminSupportPage from "./pages/admin/AdminSupportPage";
import AdminFaqContentPage from "./pages/admin/AdminFaqContentPage";
import AdminOutboxPage from "./pages/admin/AdminOutboxPage";
import OperationsLayout from "./layouts/OperationsLayout";
import OperationsDashboardPage from "./pages/operations/OperationsDashboardPage";
import OperationsRoomMapPage from "./pages/operations/OperationsRoomMapPage";
import { LoadingState } from "./components/common/States";
import ForbiddenPage from "./pages/ForbiddenPage";
import NotFoundPage from "./pages/NotFoundPage";
import { STAFF_PORTAL_ROUTES } from "./routes/moduleRegistry";
import {
  AdminRoute,
  GuestRoute,
  OperationsRoute,
  ProtectedRoute,
  RoleRoute,
} from "./routes/ProtectedRoute";
import { ROLES } from "./shared/auth/rbac";
import { CompareProvider } from "./contexts/CompareContext";

const OperationsCalendarPage = lazy(() => import("./pages/operations/OperationsCalendarPage"));
const OperationsFrontDeskPage = lazy(() => import("./pages/operations/OperationsFrontDeskPage"));
const OperationsStaysPage = lazy(() => import("./pages/operations/OperationsStaysPage"));
const OperationsMaintenancePage = lazy(() => import("./pages/operations/OperationsMaintenancePage"));
const OperationsStayRequestsPage = lazy(() => import("./pages/operations/OperationsStayRequestsPage"));
const OperationsAnalyticsPage = lazy(() => import("./pages/operations/OperationsAnalyticsPage"));
const OperationsLogsPage = lazy(() => import("./pages/operations/OperationsLogsPage"));

function OperationsFallback({ labelKey }) {
  const { t } = useTranslation("operations");
  return <LoadingState label={t(labelKey)} />;
}

function LogoutResetWatcher() {
  const location = useLocation();
  const auth = useOptionalAuth();
  const justLoggedOut = Boolean(auth?.justLoggedOut);
  const clearJustLoggedOut = auth?.clearJustLoggedOut;

  useEffect(() => {
    if (justLoggedOut && location.pathname === "/") {
      clearJustLoggedOut?.();
    }
  }, [clearJustLoggedOut, justLoggedOut, location.pathname]);

  return null;
}

export default function App() {
  return (
    <CompareProvider>
    <>
      <LogoutResetWatcher />
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={<HomePage />} />
          <Route path="rooms" element={<SearchPage />} />
          <Route path="rooms/:roomId" element={<RoomDetailPage />} />
          <Route path="compare" element={<ComparePage />} />
          <Route path="wishlist" element={<ProtectedRoute><RoomCollectionPage kind="wishlist" /></ProtectedRoute>} />
          <Route path="recently-viewed" element={<ProtectedRoute><RoomCollectionPage kind="recentlyViewed" /></ProtectedRoute>} />
          <Route path="help" element={<HelpCenterPage />} />
          <Route
            path="login"
            element={
              <GuestRoute>
                <LoginPage />
              </GuestRoute>
            }
          />
          <Route
            path="register"
            element={
              <GuestRoute>
                <RegisterPage />
              </GuestRoute>
            }
          />
          <Route
            path="forgot-password"
            element={
              <GuestRoute>
                <ForgotPasswordPage />
              </GuestRoute>
            }
          />
          <Route
            path="reset-password"
            element={
              <GuestRoute>
                <ResetPasswordPage />
              </GuestRoute>
            }
          />
          <Route
            path="auth/google/callback"
            element={
              <GuestRoute>
                <GoogleCallbackPage />
              </GuestRoute>
            }
          />
          <Route
            path="checkout/:roomId"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="booking/success/:bookingId"
            element={
              <ProtectedRoute>
                <BookingResultPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="bookings"
            element={
              <ProtectedRoute>
                <MyBookingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="bookings/:bookingId"
            element={
              <ProtectedRoute>
                <BookingDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="reviews"
            element={
              <ProtectedRoute>
                <MyReviewsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="account"
            element={
              <ProtectedRoute>
                <AccountLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<ProfilePage />} />
            <Route path="profile" element={<Navigate to="/account" replace />} />
            <Route path="security" element={<SecurityPage />} />
            <Route
              path="support"
              element={
                <RoleRoute allowedRoles={[ROLES.CUSTOMER]}>
                  <CustomerSupportPage />
                </RoleRoute>
              }
            />
          </Route>

          {import.meta.env.DEV && (
            <Route path="dev/ui" element={<DesignSystemShowcasePage />} />
          )}

          <Route path="forbidden" element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route
          path="management"
          element={
            <RoleRoute allowedRoles={[ROLES.MANAGER, ROLES.ADMIN]}>
              <Navigate to="/operations" replace />
            </RoleRoute>
          }
        />

        <Route
          path="operations"
          element={
            <OperationsRoute>
              <OperationsLayout />
            </OperationsRoute>
          }
        >
          <Route index element={<OperationsDashboardPage />} />
          <Route
            path="reception"
            element={
              <RoleRoute allowedRoles={[ROLES.RECEPTIONIST, ROLES.MANAGER, ROLES.ADMIN]}>
                <Navigate to="/operations" replace />
              </RoleRoute>
            }
          />
          <Route path="housekeeping" element={<OperationsDashboardPage />} />
          <Route path="rooms" element={<OperationsRoomMapPage />} />
          <Route
            path="calendar"
            element={
              <Suspense fallback={<OperationsFallback labelKey="calendar.loading" />}>
                <OperationsCalendarPage />
              </Suspense>
            }
          />
          <Route
            path="front-desk"
            element={
              <Suspense fallback={<OperationsFallback labelKey="frontDesk.loading" />}>
                <OperationsFrontDeskPage />
              </Suspense>
            }
          />
          <Route
            path="stays"
            element={
              <Suspense fallback={<OperationsFallback labelKey="stays.loading" />}>
                <OperationsStaysPage />
              </Suspense>
            }
          />
          <Route
            path="maintenance"
            element={
              <Suspense fallback={<OperationsFallback labelKey="maintenance.loading" />}>
                <OperationsMaintenancePage />
              </Suspense>
            }
          />
          <Route
            path="requests"
            element={
              <Suspense fallback={<OperationsFallback labelKey="stayRequests.loading" />}>
                <OperationsStayRequestsPage />
              </Suspense>
            }
          />
          <Route
            path="analytics"
            element={
              <Suspense fallback={<OperationsFallback labelKey="analytics.loading" />}>
                <OperationsAnalyticsPage />
              </Suspense>
            }
          />
          <Route
            path="logs"
            element={
              <Suspense fallback={<OperationsFallback labelKey="logs.loading" />}>
                <OperationsLogsPage />
              </Suspense>
            }
          />
        </Route>

        <Route
          path="admin/rooms"
          element={
            <RoleRoute allowedRoles={[ROLES.MANAGER, ROLES.ADMIN]}>
              <AdminLayout />
            </RoleRoute>
          }
        >
          <Route index element={<AdminRoomsPage />} />
        </Route>

        <Route
          path="admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="bookings" element={<AdminBookingsPage />} />
          <Route path="reviews" element={<AdminReviewsPage />} />
          <Route path="notifications" element={<AdminNotificationsPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="staff" element={<AdminStaffPage />} />
          <Route path="roles" element={<AdminRolesPage />} />
          <Route path="audit-logs" element={<AdminAuditLogsPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="support" element={<AdminSupportPage />} />
          <Route path="faq" element={<AdminFaqContentPage />} />
          <Route path="outbox" element={<AdminOutboxPage />} />
        </Route>

        {STAFF_PORTAL_ROUTES.map((portal) => (
          <Route
            key={portal.path}
            path={portal.path}
            element={
              <RoleRoute allowedRoles={portal.allowedRoles}>
                <DashboardLayout
                  portalTitle="CloudStay Workspace"
                  navAriaLabel="Điều hướng cổng làm việc"
                />
              </RoleRoute>
            }
          >
            <Route index element={portal.element} />
          </Route>
        ))}
      </Routes>
    </>
    </CompareProvider>
  );
}
