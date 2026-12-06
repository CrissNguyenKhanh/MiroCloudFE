import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { orderIntentSlot, readOrderIntent } from "../components/services/serviceOrderIntent";
import { ProtectedRoute } from "../routes/ProtectedRoute";
import { todayISO } from "../utils/date";
import ServiceCatalogPage from "./ServiceCatalogPage";
import ServiceOrderPage from "./ServiceOrderPage";
import ServiceOrderResultPage from "./ServiceOrderResultPage";

const mocks = vi.hoisted(() => ({
  list: vi.fn(), mine: vi.fn(), create: vi.fn(), getOwn: vi.fn(),
  auth: { user: { id: "user-one" }, isAuthenticated: true },
}));

vi.mock("../api", () => ({
  api: { serviceCatalog: { list: mocks.list }, bookings: { mine: mocks.mine },
    serviceOrders: { create: mocks.create, getOwn: mocks.getOwn } },
  getErrorMessage: (error) => error.message,
}));
vi.mock("../contexts/AuthContext", () => ({ useAuth: () => mocks.auth }));

const serviceId = "22222222-2222-4222-8222-222222222222";
const bookingId = "11111111-1111-4111-8111-111111111111";
const orderId = "33333333-3333-4333-8333-333333333333";
const route = `/services/${serviceId}/order`;
const available = { id: serviceId, name: "Bữa sáng", priceAmount: 120000, availabilityStatus: "AVAILABLE" };
const booking = { id: bookingId, code: "BK-123", checkOutDate: "2099-01-02", status: "confirmed" };
const order = { id: orderId, bookingId, serviceId, quantity: 2, serviceName: "Bữa sáng", unitPrice: 125000, totalAmount: 250000 };

function LoginDestination() {
  const { state } = useLocation();
  return <p>Đăng nhập lại {state?.from}</p>;
}

function tree(path = route) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/services" element={<ServiceCatalogPage />} />
        <Route path="/services/:serviceId/order" element={<ProtectedRoute><ServiceOrderPage /></ProtectedRoute>} />
        <Route path="/services/orders/:orderId" element={<ProtectedRoute><ServiceOrderResultPage /></ProtectedRoute>} />
        <Route path="/login" element={<LoginDestination />} />
      </Routes>
    </MemoryRouter>
  );
}

async function confirm() {
  fireEvent.change(await screen.findByRole("combobox", { name: "Booking" }), { target: { value: bookingId } });
  fireEvent.change(screen.getByRole("spinbutton", { name: "Số lượng" }), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: "Tiếp tục xác nhận" }));
  return screen.getByRole("button", { name: "Xác nhận đặt" });
}

beforeEach(() => {
  sessionStorage.clear();
  mocks.auth = { user: { id: "user-one" }, isAuthenticated: true };
  mocks.list.mockReset().mockResolvedValue([available]);
  mocks.mine.mockReset().mockResolvedValue({ data: [booking], meta: { total: 1 } });
  mocks.create.mockReset();
  mocks.getOwn.mockReset().mockResolvedValue(order);
});
afterEach(cleanup);

it("shows a confirmation, persists before POST, limits double-click and displays authoritative price", async () => {
  let complete;
  mocks.create.mockImplementation((intent) => {
    expect(readOrderIntent(orderIntentSlot("user-one", serviceId), serviceId)).toEqual(intent);
    return new Promise((resolve) => { complete = resolve; });
  });
  render(tree());
  expect(screen.getByRole("status")).toHaveTextContent("Đang tải");
  const button = await confirm();
  expect(mocks.create).not.toHaveBeenCalled();
  fireEvent.click(button);
  fireEvent.click(button);
  expect(mocks.create).toHaveBeenCalledTimes(1);
  expect(mocks.create.mock.calls[0][0]).toMatchObject({ bookingId, serviceId, quantity: 2, expectedTotal: 240000 });
  await act(async () => complete(order));
  expect(await screen.findByRole("heading", { name: "Đã đặt dịch vụ" })).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("Giá đã cập nhật");
  expect(screen.getByText(orderId)).toBeVisible();
  expect(mocks.getOwn).toHaveBeenCalledWith(orderId);
  expect(readOrderIntent(orderIntentSlot("user-one", serviceId), serviceId)).toBeNull();
});

it.each(["TIMEOUT", "NETWORK_ERROR", "INTERNAL_ERROR", "INVALID_RESPONSE"])(
  "restores and replays exactly after %s even without eligible catalog/booking data", async (code) => {
    mocks.create.mockRejectedValueOnce(Object.assign(new Error("Chưa rõ"), { code, status: code === "INTERNAL_ERROR" ? 500 : 0 }))
      .mockResolvedValueOnce(order);
    const first = render(tree());
    fireEvent.click(await confirm());
    expect(await screen.findByRole("button", { name: "Gửi lại cùng yêu cầu" })).toBeVisible();
    const original = mocks.create.mock.calls[0][0];
    first.unmount();
    mocks.list.mockRejectedValue(new Error("Lỗi catalog"));
    mocks.mine.mockRejectedValue(new Error("Lỗi booking"));
    render(tree());
    fireEvent.click(screen.getByRole("button", { name: "Gửi lại cùng yêu cầu" }));
    expect(await screen.findByRole("heading", { name: "Đã đặt dịch vụ" })).toBeVisible();
    expect(mocks.create.mock.calls[1][0]).toEqual(original);
    expect(mocks.list).toHaveBeenCalledTimes(1);
  },
);

it("preserves the intent on 401 and scopes it to the original session and route", async () => {
  mocks.create.mockRejectedValueOnce(Object.assign(new Error("Phiên đã hết"), { status: 401, code: "INVALID_TOKEN" }));
  const first = render(tree());
  fireEvent.click(await confirm());
  expect(await screen.findByRole("alert")).toHaveTextContent("Phiên đã hết");
  const stored = mocks.create.mock.calls[0][0];
  mocks.auth = { isAuthenticated: false, user: null };
  first.rerender(tree());
  expect(await screen.findByText(`Đăng nhập lại ${route}`)).toBeVisible();
  expect(readOrderIntent(orderIntentSlot("user-one", serviceId), serviceId)).toEqual(stored);
  first.unmount();
  mocks.auth = { user: { id: "user-two" }, isAuthenticated: true };
  render(tree());
  expect(await screen.findByRole("combobox", { name: "Booking" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Gửi lại cùng yêu cầu" })).not.toBeInTheDocument();
});

it("ignores a late result after the order page changes to another user", async () => {
  let finish;
  mocks.create.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  const page = render(tree());
  fireEvent.click(await confirm());
  mocks.auth = { user: { id: "user-two" }, isAuthenticated: true };
  page.rerender(tree());
  await screen.findByRole("combobox", { name: "Booking" });
  await act(async () => finish(order));
  expect(screen.queryByRole("heading", { name: "Đã đặt dịch vụ" })).not.toBeInTheDocument();
  expect(mocks.getOwn).not.toHaveBeenCalled();
});

it("supports later pages when the current page contains only checkouts today", async () => {
  mocks.mine.mockResolvedValueOnce({ data: [{ ...booking, checkOutDate: todayISO() }], meta: { total: 21 } })
    .mockResolvedValueOnce({ data: [booking], meta: { total: 21 } });
  render(tree());
  expect(await screen.findByRole("heading", { name: "Chưa có booking đủ điều kiện trên trang đã tải" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Tải thêm booking" }));
  expect(await screen.findByRole("option", { name: /BK-123/ })).toBeInTheDocument();
  expect(mocks.mine).toHaveBeenLastCalledWith({ status: "CONFIRMED", when: "upcoming", page: 2, limit: 20 });
});

it("displays CTA only for available services and blocks unavailable direct entry", async () => {
  const unavailable = { ...available, id: orderId, name: "Tạm đóng", availabilityStatus: "UNAVAILABLE" };
  mocks.list.mockResolvedValue([available, unavailable]);
  const catalog = render(tree("/services"));
  const link = await screen.findByRole("link", { name: "Đặt dịch vụ" });
  expect(link).toHaveAttribute("href", route);
  expect(screen.getAllByRole("link", { name: "Đặt dịch vụ" })).toHaveLength(1);
  catalog.unmount();
  render(tree(`/services/${orderId}/order`));
  expect(await screen.findByRole("heading", { name: "Dịch vụ hiện không khả dụng" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Tiếp tục xác nhận" })).not.toBeInTheDocument();
});

it("loads an own receipt directly and retries a failed fetch without inventing success", async () => {
  mocks.getOwn.mockRejectedValueOnce(new Error("Không tìm thấy đơn dịch vụ"));
  render(tree(`/services/orders/${orderId}`));
  expect(await screen.findByRole("alert")).toHaveTextContent("Không tìm thấy");
  expect(screen.queryByRole("heading", { name: "Đã đặt dịch vụ" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(await screen.findByRole("heading", { name: "Đã đặt dịch vụ" })).toBeVisible();
  expect(mocks.getOwn).toHaveBeenCalledTimes(2);
});
