import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import AdminLayout from "./layouts/AdminLayout";
import HomePage from "./pages/HomePage";
import SearchPage from "./pages/SearchPage";
import RoomDetailPage from "./pages/RoomDetailPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import CheckoutPage from "./pages/CheckoutPage";
import BookingResultPage from "./pages/BookingResultPage";
import MyBookingsPage from "./pages/MyBookingsPage";
import MyReviewsPage from "./pages/MyReviewsPage";
import NotificationsPage from "./pages/NotificationsPage";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminRoomsPage from "./pages/admin/AdminRoomsPage";
import AdminBookingsPage from "./pages/admin/AdminBookingsPage";
import AdminReviewsPage from "./pages/admin/AdminReviewsPage";
import AdminNotificationsPage from "./pages/admin/AdminNotificationsPage";
import AdminUsersPage from "./pages/admin/AdminUsersPage";
import AdminOutboxPage from "./pages/admin/AdminOutboxPage";
import OperationsLayout from "./layouts/OperationsLayout";
import OperationsDashboardPage from "./pages/operations/OperationsDashboardPage";
import OperationsRoomMapPage from "./pages/operations/OperationsRoomMapPage";
import { LoadingState } from "./components/common/States";
const OperationsCalendarPage = lazy(() => import("./pages/operations/OperationsCalendarPage"));
const OperationsFrontDeskPage = lazy(() => import("./pages/operations/OperationsFrontDeskPage"));
const OperationsStaysPage = lazy(() => import("./pages/operations/OperationsStaysPage"));
const OperationsMaintenancePage = lazy(() => import("./pages/operations/OperationsMaintenancePage"));
const OperationsStayRequestsPage = lazy(() => import("./pages/operations/OperationsStayRequestsPage"));
const OperationsAnalyticsPage = lazy(() => import("./pages/operations/OperationsAnalyticsPage"));
const OperationsLogsPage = lazy(() => import("./pages/operations/OperationsLogsPage"));
import ForbiddenPage from "./pages/ForbiddenPage";
import NotFoundPage from "./pages/NotFoundPage";
import { AdminRoute, OperationsRoute, ProtectedRoute } from "./routes/ProtectedRoute";

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="rooms" element={<SearchPage />} />
        <Route path="rooms/:roomId" element={<RoomDetailPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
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
        <Route path="forbidden" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route
        path="operations"
        element={<OperationsRoute><OperationsLayout /></OperationsRoute>}
      >
        <Route index element={<OperationsDashboardPage />} />
        <Route path="housekeeping" element={<OperationsDashboardPage />} />
        <Route path="rooms" element={<OperationsRoomMapPage />} />
        <Route path="calendar" element={<Suspense fallback={<LoadingState label="Äang táº£i lá»‹châ€¦" />}><OperationsCalendarPage /></Suspense>} />
        <Route path="front-desk" element={<Suspense fallback={<LoadingState label="Äang táº£i danh sÃ¡châ€¦" />}><OperationsFrontDeskPage /></Suspense>} />
        <Route path="stays" element={<Suspense fallback={<LoadingState label="Äang táº£i danh sÃ¡ch lÆ°u trÃºâ€¦" />}><OperationsStaysPage /></Suspense>} />
        <Route path="maintenance" element={<Suspense fallback={<LoadingState label="Loading maintenance requests…" />}><OperationsMaintenancePage /></Suspense>} />
        <Route path="requests" element={<Suspense fallback={<LoadingState label="Loading stay requests…" />}><OperationsStayRequestsPage /></Suspense>} />
        <Route path="analytics" element={<Suspense fallback={<LoadingState label="Loading room usage…" />}><OperationsAnalyticsPage /></Suspense>} />
        <Route path="logs" element={<Suspense fallback={<LoadingState label="Loading operation history…" />}><OperationsLogsPage /></Suspense>} />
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
        <Route path="rooms" element={<AdminRoomsPage />} />
        <Route path="bookings" element={<AdminBookingsPage />} />
        <Route path="reviews" element={<AdminReviewsPage />} />
        <Route path="notifications" element={<AdminNotificationsPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="outbox" element={<AdminOutboxPage />} />
      </Route>
    </Routes>
  );
}
