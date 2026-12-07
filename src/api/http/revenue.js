import { ApiError } from "../errors";
import { fromApi } from "./mapping";

const digits = /^(0|[1-9]\d*)$/;
const signed = /^-?(0|[1-9]\d*)$/;
const date = /^\d{4}-\d{2}-\d{2}$/;
const matches = (pattern, value) => typeof value === "string" && pattern.test(value);
const integers = (data, keys) => keys.every((key) => matches(digits, data?.[key]));
const validCash = (cash) => integers(cash, ["grossAmount", "refundedAmount", "paymentCount", "refundCount", "averagePaymentAmount"])
  && matches(signed, cash.netAmount);
const validMetrics = (data) => validCash(data?.cash)
  && integers(data.bookings, ["bookingCount", "originalAmount", "discountAmount", "finalAmount"])
  && integers(data.services, ["completedCount", "uncollectedAmount"]);
const validRange = (range) => matches(date, range?.from) && matches(date, range?.to) && range.from < range.to;

export function createRevenueHttpApi(request) {
  return {
    async report(query) {
      const report = fromApi(await request("/api/v1/reports/revenue", { query }));
      const rows = report?.series;
      if (report?.currency !== "VND" || report.timezone !== query.timezone
        || report.granularity !== query.granularity || !validRange(report.range)
        || report.range.from !== query.from || report.range.to !== query.to
        || !validMetrics(report.summary) || !validRange(report.previous?.range)
        || !validCash(report.previous?.summary?.cash)
        || !matches(signed, report.comparison?.netChangeAmount)
        || !(report.comparison.netChangePercent === null || matches(/^-?\d+\.\d{2}$/, report.comparison.netChangePercent))
        || !Array.isArray(rows) || rows.length < 1 || rows.length > 366
        || rows[0]?.from !== report.range.from || rows.at(-1)?.to !== report.range.to
        || !rows.every((row, index) => validRange(row) && validMetrics(row)
          && (index === 0 || rows[index - 1].to === row.from))) {
        throw new ApiError("Máy chủ trả về báo cáo không hợp lệ.", { code: "INVALID_RESPONSE" });
      }
      return report;
    },
  };
}
