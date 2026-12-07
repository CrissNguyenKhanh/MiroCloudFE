import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, test, vi } from "vitest";
import RevenuePage from "./RevenuePage";
import { makeRevenueCsv } from "../components/revenue/revenueCsv";
import { presetDates, revenueMoney, revenuePresets, validRevenueRange } from "../components/revenue/revenueFormat";

const state = vi.hoisted(() => ({ api: { revenue: { report: vi.fn() } }, user: { id: "owner", role: "ADMIN" } }));
vi.mock("../api", () => ({ api: state.api, getErrorMessage: (error) => error.message }));
vi.mock("../contexts/AuthContext", () => ({ useAuth: () => ({ user: state.user }) }));

const emptyCash = { grossAmount: "0", refundedAmount: "0", netAmount: "0", paymentCount: "0", refundCount: "0", averagePaymentAmount: "0" };
const empty = { cash: emptyCash, bookings: { bookingCount: "0", originalAmount: "0", discountAmount: "0", finalAmount: "0" },
  services: { completedCount: "0", uncollectedAmount: "0" } };
function report(query, options) {
  const range = { from: query.from, to: query.to };
  const summary = { ...empty, ...options };
  return { range, granularity: query.granularity, summary, series: [{ ...range, ...summary }],
    previous: { range: { from: "2024-01-01", to: "2024-01-02" }, summary: { cash: emptyCash } },
    comparison: { netChangeAmount: "0", netChangePercent: null } };
}
function open() {
  return render(<MemoryRouter initialEntries={["/reports/revenue"]}><Routes>
    <Route path="/reports/revenue" element={<RevenuePage />} />
    <Route path="/forbidden" element={<p>Từ chối truy cập</p>} />
  </Routes></MemoryRouter>);
}

beforeEach(() => {
  state.user = { id: "owner", role: "ADMIN" };
  state.api.revenue.report.mockReset();
});

test("shows loading, error, retry, empty report and unavailable comparison", async () => {
  let reject;
  state.api.revenue.report.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }))
    .mockImplementation(async (query) => report(query));
  open();
  expect(screen.getByRole("status")).toHaveTextContent("Đang tổng hợp");
  expect(screen.getByRole("button", { name: "Xuất CSV" })).toBeDisabled();
  await act(() => reject(Error("Lỗi PostgreSQL")));
  expect(screen.getByRole("alert")).toHaveTextContent("Lỗi PostgreSQL");
  await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(await screen.findByText("Không có giao dịch hoặc booking trong kỳ")).toBeVisible();
  expect(screen.getByText(/không tính % thay đổi/)).toBeVisible();
  expect(screen.getByRole("table")).toBeVisible();
  expect(state.api.revenue.report.mock.calls[1][0]).toEqual(state.api.revenue.report.mock.calls[0][0]);
});

test("queries the inclusive end as next day and renders exact amounts in chart and table", async () => {
  const cash = { ...emptyCash, grossAmount: "9007199254740993", refundedAmount: "9007199254740994",
    netAmount: "-1", paymentCount: "1", refundCount: "1", averagePaymentAmount: "9007199254740993" };
  state.user.role = "MANAGER";
  state.api.revenue.report.mockImplementation(async (query) => report(query, { cash }));
  open();
  await screen.findByRole("table");
  fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2042-01-01" } });
  fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2042-01-03" } });
  fireEvent.change(screen.getByLabelText("Nhóm theo"), { target: { value: "month" } });
  await userEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
  expect(state.api.revenue.report).toHaveBeenLastCalledWith({
    from: "2042-01-01", to: "2042-01-04", granularity: "month", timezone: "Asia/Ho_Chi_Minh",
  });
  const table = await screen.findByRole("table");
  const cells = within(table).getAllByRole("cell");
  expect(cells[0].textContent).toBe(revenueMoney("9007199254740993"));
  expect(cells[2].textContent).toBe(revenueMoney("-1"));
  expect(screen.getByTitle((_, element) => element.title.includes(revenueMoney("9007199254740993")))).toBeInTheDocument();
});

test("discards a response from an earlier filter after the newer report succeeds", async () => {
  let respond;
  state.api.revenue.report.mockImplementationOnce((query) => new Promise((resolve) => {
    respond = () => resolve(report(query, { cash: { ...emptyCash, grossAmount: "500", paymentCount: "1" } }));
  })).mockImplementation(async (query) => report(query));
  open();
  await userEvent.click(screen.getByRole("button", { name: "Hôm nay" }));
  expect(await screen.findByText("Không có giao dịch hoặc booking trong kỳ")).toBeVisible();
  await act(() => respond());
  expect(screen.getByText("Không có giao dịch hoặc booking trong kỳ")).toBeVisible();
  expect(screen.queryByText(revenueMoney("500"))).not.toBeInTheDocument();
});

test("unprivileged staff are redirected before querying", async () => {
  state.user.role = "RECEPTIONIST";
  open();
  await waitFor(() => expect(screen.getByText("Từ chối truy cập")).toBeVisible());
  expect(state.api.revenue.report).not.toHaveBeenCalled();
});

test("preset follows Vietnam midnight, leap day and inclusive 366-day limit", () => {
  const now = new Date("2024-02-29T17:00:00Z");
  expect(presetDates(revenuePresets[1], now)).toEqual({ from: "2024-02-24", end: "2024-03-01" });
  expect(presetDates(revenuePresets[3], now)).toEqual({ from: "2024-03-01", end: "2024-03-01" });
  expect(validRevenueRange("2024-01-01", "2024-12-31")).toBe(true);
  expect(validRevenueRange("2024-01-01", "2025-01-01")).toBe(false);
  expect(validRevenueRange("2025-02-29", "2025-03-01")).toBe(false);
});

test("CSV escapes formulas and quotes and retains exact large and negative integers", () => {
  const csv = makeRevenueCsv([{ ...empty, from: '  =SUM("1,2")', to: "\t@SUM(1,2)",
    cash: { ...emptyCash, grossAmount: "9007199254740993", netAmount: "-9007199254740993", paymentCount: "+1+1" } }]);
  expect(csv).toMatch(/^\uFEFF"Từ ngày","Đến trước ngày"/);
  expect(csv).toContain(`"'  =SUM(""1,2"")","'\t@SUM(1,2)",9007199254740993,0,-9007199254740993,"'+1+1",0,0`);
  expect(csv.endsWith("\r\n")).toBe(true);
});
