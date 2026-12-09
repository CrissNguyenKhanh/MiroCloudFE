import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ServiceOrderManagementPage from "./ServiceOrderManagementPage";
import MyServiceOrdersPage from "./MyServiceOrdersPage";

const mocks = vi.hoisted(() => ({ user: { id: "staff-id", role: "receptionist" },
  listStaff: vi.fn(), listOwn: vi.fn(), getStaff: vi.fn(), transition: vi.fn() }));
vi.mock("../api", () => ({
  api: { serviceOrders: { listStaff: mocks.listStaff, listOwn: mocks.listOwn, getStaff: mocks.getStaff, transition: mocks.transition } },
  getErrorMessage: (error) => error.message,
}));
vi.mock("../contexts/AuthContext", () => ({ useAuth: () => ({ user: mocks.user }) }));

const order = { id: "order-id", bookingId: "booking-id", bookingCode: "BK-123", serviceName: "Bữa sáng",
  quantity: 1, unitPrice: 120000, totalAmount: 120000, status: "PLACED", version: 0, userId: "user-id",
  bookingStatus: "CONFIRMED", allowedTransitions: ["CONFIRMED", "CANCELLED"], history: [] };
function page(path) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/services/manage" element={<ServiceOrderManagementPage />} />
    <Route path="/services/manage/:id" element={<ServiceOrderManagementPage />} />
    <Route path="/services/orders" element={<MyServiceOrdersPage />} />
  </Routes></MemoryRouter>);
}
beforeEach(() => {
  mocks.user = { id: "staff-id", role: "receptionist" };
  mocks.listStaff.mockReset().mockResolvedValue({ data: [order], meta: { page: 1, limit: 20, total: 22 } });
  mocks.listOwn.mockReset().mockResolvedValue({ data: [order], meta: { page: 1, limit: 20, total: 1 } });
  mocks.getStaff.mockReset().mockResolvedValue(order);
  mocks.transition.mockReset().mockResolvedValue({});
});
afterEach(cleanup);

it("shows staff table and sends scoped search/status/date/pagination", async () => {
  page("/services/manage");
  expect(await screen.findByRole("table")).toBeVisible();
  expect(screen.getByRole("link", { name: "Xem đơn" })).toHaveAttribute("href", "/services/manage/order-id");
  fireEvent.change(screen.getByLabelText("Mã đơn hoặc mã booking"), { target: { value: "BK-" } });
  fireEvent.change(screen.getByLabelText("Trạng thái"), { target: { value: "PLACED" } });
  fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-12-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
  await waitFor(() => expect(mocks.listStaff).toHaveBeenLastCalledWith({ q: "BK-", status: "PLACED", from: "2026-12-01", page: 1, limit: 20 }));
  fireEvent.click(await screen.findByRole("button", { name: "Trang sau" }));
  await waitFor(() => expect(mocks.listStaff).toHaveBeenLastCalledWith({ q: "BK-", status: "PLACED", from: "2026-12-01", page: 2, limit: 20 }));
});

it("denies staff UI for support and renders customer list without any manage access", async () => {
  mocks.user = { id: "support-id", role: "support" };
  const previous = page("/services/manage");
  expect(screen.getByRole("alert")).toHaveTextContent("Không có quyền");
  expect(mocks.listStaff).not.toHaveBeenCalled();
  previous.unmount();
  mocks.user = { id: "customer-id", role: "user" };
  page("/services/orders");
  expect(await screen.findByRole("link", { name: "Xem đơn" })).toHaveAttribute("href", "/services/orders/order-id");
  expect(mocks.listOwn).toHaveBeenCalledOnce();
  expect(mocks.getStaff).not.toHaveBeenCalled();
});

it("confirms a staff action and retries same key/version after a network error, then reads latest data", async () => {
  mocks.transition.mockRejectedValueOnce(new Error("Mất kết nối"));
  mocks.getStaff.mockResolvedValueOnce(order).mockResolvedValueOnce({
    ...order, status: "CONFIRMED", version: 1, allowedTransitions: ["IN_PROGRESS"], history: [{
      fromVersion: 0, fromStatus: "PLACED", toStatus: "CONFIRMED", actorUserId: "staff-id",
      changedAt: "2026-12-06T12:00:00Z", reason: null,
    }],
  });
  page("/services/manage/order-id");
  fireEvent.click(await screen.findByRole("button", { name: "Tiếp nhận" }));
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(mocks.transition).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));
  fireEvent.click(await screen.findByRole("button", { name: "Gửi lại cùng yêu cầu" }));
  expect(await screen.findByText("Người xử lý staff-id")).toBeVisible();
  expect(mocks.transition.mock.calls[1]).toEqual(mocks.transition.mock.calls[0]);
  expect(mocks.getStaff).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("button", { name: "Bắt đầu xử lý" })).toBeVisible();
});

it("requires a cancellation reason and refreshes after stale action without resubmitting", async () => {
  mocks.transition.mockRejectedValueOnce(Object.assign(new Error("Đơn đã thay đổi"), { status: 409 }));
  page("/services/manage/order-id");
  fireEvent.click(await screen.findByRole("button", { name: "Hủy đơn" }));
  fireEvent.change(screen.getByLabelText("Lý do hủy"), { target: { value: "Khách đổi kế hoạch" } });
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Đơn đã thay đổi");
  fireEvent.click(screen.getByRole("button", { name: "Tải lại đơn" }));
  await waitFor(() => expect(mocks.getStaff).toHaveBeenCalledTimes(2));
  expect(mocks.transition).toHaveBeenCalledTimes(1);
  expect(mocks.transition.mock.calls[0][1]).toMatchObject({ status: "CANCELLED", reason: "Khách đổi kế hoạch", version: 0 });
});
