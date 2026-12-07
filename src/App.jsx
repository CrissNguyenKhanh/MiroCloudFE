import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import { PromotionsPage } from "./components/bookings/PromotionOptions";
import AdminLayout from "./layouts/AdminLayout";
import HomePage from "./pages/HomePage";
import SearchPage from "./pages/SearchPage";
import ServiceCatalogPage from "./pages/ServiceCatalogPage";
import { LoadingState } from "./components/common/States";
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
const OperationsCalendarPage = lazy(() => import("./pages/operations/OperationsCalendarPage"));
const OperationsFrontDeskPage = lazy(() => import("./pages/operations/OperationsFrontDeskPage"));
import ForbiddenPage from "./pages/ForbiddenPage";
import NotFoundPage from "./pages/NotFoundPage";
import { AdminRoute, OperationsRoute, ProtectedRoute } from "./routes/ProtectedRoute";

const ServiceOrderManagementPage = lazy(() => import("./pages/ServiceOrderManagementPage"));
const ServiceOrderPage = lazy(() => import("./pages/ServiceOrderPage"));
const ServiceOrderResultPage = lazy(() => import("./pages/ServiceOrderResultPage"));
const MyServiceOrdersPage = lazy(() => import("./pages/MyServiceOrdersPage"));
const ServiceCatalogAdminPage = lazy(() => import("./pages/ServiceCatalogAdminPage"));
const MembershipPage = lazy(() => import("./pages/MembershipPage"));
const MembershipManagementPage = lazy(() => import("./pages/MembershipManagementPage"));
const PromotionManagementPage = lazy(() => import("./pages/PromotionManagementPage"));
const InvoicesPage = lazy(() => import("./pages/InvoicesPage"));
const InvoiceDetailPage = lazy(() => import("./pages/InvoiceDetailPage"));
const RevenuePage = lazy(() => import("./pages/RevenuePage"));
const RefundsPage = lazy(() => import("./pages/RefundsPage"));
const StaffBookingBillingPage = lazy(() => import("./pages/StaffBookingBillingPage"));

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="rooms" element={<SearchPage />} />
        <Route path="services" element={<ServiceCatalogPage />} />
        <Route path="services/admin" element={<ProtectedRoute>
          <Suspense fallback={<LoadingState label="Đang mở danh mục quản trị…" />}><ServiceCatalogAdminPage /></Suspense>
        </ProtectedRoute>} />
        <Route path="services/:serviceId/order" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở trang dịch vụ…" />}><ServiceOrderPage /></Suspense></ProtectedRoute>} />
        <Route path="services/orders" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở trang dịch vụ…" />}><MyServiceOrdersPage /></Suspense></ProtectedRoute>} />
        <Route path="services/orders/:orderId" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở trang dịch vụ…" />}><ServiceOrderResultPage /></Suspense></ProtectedRoute>} />
        <Route path="services/manage" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở trang dịch vụ…" />}><ServiceOrderManagementPage /></Suspense></ProtectedRoute>} />
        <Route path="services/manage/:id" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở trang dịch vụ…" />}><ServiceOrderManagementPage /></Suspense></ProtectedRoute>} />
        <Route path="services/manage/billing/:bookingId" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở tổng kết chi phí…" />}><StaffBookingBillingPage /></Suspense></ProtectedRoute>} />
        <Route path="promotions" element={<Suspense fallback={<LoadingState label="Đang mở ưu đãi…" />}><PromotionsPage /></Suspense>} />
        <Route path="promotions/manage" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở quản lý ưu đãi…" />}><PromotionManagementPage /></Suspense></ProtectedRoute>} />
        <Route path="reports/revenue" element={<ProtectedRoute>
          <Suspense fallback={<LoadingState label="Đang mở báo cáo…" />}><RevenuePage /></Suspense>
        </ProtectedRoute>} />
        <Route path="payments/refunds" element={<ProtectedRoute>
          <Suspense fallback={<LoadingState label="Đang mở hoàn tiền…" />}><RefundsPage /></Suspense>
        </ProtectedRoute>} />
        <Route path="invoices" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở chứng từ…" />}><InvoicesPage /></Suspense></ProtectedRoute>} />
        <Route path="invoices/:id" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở chứng từ…" />}><InvoiceDetailPage /></Suspense></ProtectedRoute>} />
        <Route path="invoices/staff" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở chứng từ…" />}><InvoicesPage staff /></Suspense></ProtectedRoute>} />
        <Route path="invoices/staff/:id" element={<ProtectedRoute><Suspense fallback={<LoadingState label="Đang mở chứng từ…" />}><InvoiceDetailPage staff /></Suspense></ProtectedRoute>} />
        <Route path="membership" element={<ProtectedRoute>
          <Suspense fallback={<LoadingState label="Đang mở hồ sơ thành viên…" />}><MembershipPage /></Suspense>
        </ProtectedRoute>} />
        <Route path="membership/manage/:id?" element={<ProtectedRoute>
          <Suspense fallback={<LoadingState label="Đang mở quản lý thành viên…" />}><MembershipManagementPage /></Suspense>
        </ProtectedRoute>} />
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
        <Route path="calendar" element={<Suspense fallback={<LoadingState label="Đang tải lịch…" />}><OperationsCalendarPage /></Suspense>} />
        <Route path="front-desk" element={<Suspense fallback={<LoadingState label="Đang tải danh sách…" />}><OperationsFrontDeskPage /></Suspense>} />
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
