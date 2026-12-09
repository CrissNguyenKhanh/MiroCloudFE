import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import BillingSummary from "./BillingSummary";

const read = vi.hoisted(() => vi.fn());
vi.mock("../../api", () => ({
  api: { bookingBilling: { getOwn: read, getStaff: read } },
  getErrorMessage: (error) => error.message,
}));

it("separates room and service obligations after retry and refreshes on room payment", async () => {
  const items = [{ id: "one", serviceName: "Ăn sáng", quantity: 2, unitPrice: 25000, totalAmount: 50000 }];
  const summary = {
    room: { status: "PAID", bookedAmount: 100000, chargedAmount: 100000, paidAmount: 100000, dueAmount: 0 },
    services: { status: "UNPAID", items, chargedAmount: 50000, dueAmount: 50000 },
    totals: { chargedAmount: 150000, paidAmount: 100000, dueAmount: 50000 },
  };
  read.mockRejectedValueOnce(new Error("Lỗi đường truyền")).mockResolvedValue(summary);
  const view = render(<BillingSummary bookingId="booking-test" revision="pending" />);
  expect(screen.getByRole("status")).toHaveTextContent("Đang tải tổng kết chi phí");
  expect(await screen.findByRole("alert")).toHaveTextContent("Lỗi đường truyền");
  await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  const services = await screen.findByRole("region", { name: "Dịch vụ tính phí" });
  expect(within(services).getByText("Ăn sáng")).toBeVisible();
  expect(within(services).getByText("Còn phải thanh toán")).toBeVisible();
  const room = screen.getByRole("region", { name: "Tiền phòng" });
  expect(within(room).getByText("Đã thanh toán")).toBeVisible();
  view.rerender(<BillingSummary bookingId="booking-test" revision="succeeded" />);
  expect(await screen.findByText("Ăn sáng")).toBeVisible();
  expect(read).toHaveBeenCalledTimes(3);
  expect(read).toHaveBeenCalledWith("booking-test");
});
