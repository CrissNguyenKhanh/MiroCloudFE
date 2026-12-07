const columns = [
  ["Từ ngày", (row) => row.from],
  ["Đến trước ngày", (row) => row.to],
  ["Tổng tiền thu (VND)", (row) => row.cash.grossAmount, true],
  ["Tổng tiền hoàn (VND)", (row) => row.cash.refundedAmount, true],
  ["Thực thu MOCK (VND)", (row) => row.cash.netAmount, true],
  ["Số payment thành công", (row) => row.cash.paymentCount, true],
  ["Số refund thành công", (row) => row.cash.refundCount, true],
  ["Trung bình mỗi payment (VND)", (row) => row.cash.averagePaymentAmount, true],
  ["Số booking được tạo", (row) => row.bookings.bookingCount, true],
  ["Giá trước ưu đãi (VND)", (row) => row.bookings.originalAmount, true],
  ["Giảm giá (VND)", (row) => row.bookings.discountAmount, true],
  ["Giá sau ưu đãi (VND)", (row) => row.bookings.finalAmount, true],
  ["Số dịch vụ đã hoàn thành", (row) => row.services.completedCount, true],
  ["Phí dịch vụ phát sinh chưa thu (VND)", (row) => row.services.uncollectedAmount, true],
];

function csvText(value) {
  const text = String(value);
  // Quoting is CSV escaping. A leading apostrophe separately neutralizes formula cells.
  const safe = /^[\s\u0000-\u001f\u007f]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function makeRevenueCsv(series) {
  const headers = columns.map(([label]) => csvText(label));
  const rows = series.map((row) => columns.map(([, select, numeric]) => {
    const value = select(row);
    // Only validate integer literals as numeric fields. A signed total is not a formula.
    return numeric && typeof value === "string" && /^-?(0|[1-9]\d*)$/.test(value) ? value : csvText(value);
  }));
  return "\uFEFF" + [headers, ...rows].map((row) => row.join(",")).join("\r\n") + "\r\n";
}

export function downloadRevenueCsv({ range, series }) {
  const csv = new Blob([makeRevenueCsv(series)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(csv);
  const link = document.createElement("a");
  link.href = url;
  link.download = "cloudstay-thuc-thu-mock-" + range.from + "-to-" + range.to + ".csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
