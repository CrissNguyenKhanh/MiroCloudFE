import { expect, test, vi } from "vitest";
import { createRevenueHttpApi } from "./revenue";

test("revenue selects the report endpoint and preserves large signed amount strings", async () => {
  const range = { from: "2042-01-01", to: "2042-01-02" };
  const query = { ...range, timezone: "Asia/Ho_Chi_Minh", granularity: "day" };
  const cash = { gross_amount: "9007199254740993", refunded_amount: "9007199254740994",
    average_payment_amount: "9007199254740993", net_amount: "-1", payment_count: "1", refund_count: "1" };
  const summary = { cash, bookings: { booking_count: "0", original_amount: "0", discount_amount: "0", final_amount: "0" },
    services: { completed_count: "0", uncollected_amount: "0" } };
  const data = { ...query, currency: "VND", range, summary,
    previous: { range: { from: "2041-12-31", to: range.from }, summary: { cash } },
    comparison: { net_change_amount: "0", net_change_percent: "0.00" },
    series: [{ ...range, ...summary }] };
  const request = vi.fn().mockResolvedValueOnce(data)
    .mockResolvedValueOnce({ ...data, series: [{ ...range, ...summary, cash: { ...cash, gross_amount: 9007199254740993 } }] })
    .mockResolvedValueOnce({ ...data, range: { ...range, from: "2041-12-01" } })
    .mockResolvedValueOnce({ ...data, series: [] });
  const api = createRevenueHttpApi(request);
  await expect(api.report(query)).resolves.toMatchObject({ summary: { cash: { grossAmount: "9007199254740993", netAmount: "-1" } } });
  expect(request).toHaveBeenCalledWith("/api/v1/reports/revenue", { query });
  await expect(api.report(query)).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  await expect(api.report(query)).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  await expect(api.report(query)).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
});
