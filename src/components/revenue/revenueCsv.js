import commerceI18n from "../../i18n";
const columns = () => [[commerceI18n.t("commerce:mea7c92c61e"), row => row.from], [commerceI18n.t("commerce:mf5b3c66fc3"), row => row.to], [commerceI18n.t("commerce:m2a47b09dae"), row => row.cash.grossAmount, true], [commerceI18n.t("commerce:mb65f492fa8"), row => row.cash.refundedAmount, true], [commerceI18n.t("commerce:mf7c4b32aa8"), row => row.cash.netAmount, true], [commerceI18n.t("commerce:md5a313d5b2"), row => row.cash.paymentCount, true], [commerceI18n.t("commerce:m258b90a393"), row => row.cash.refundCount, true], [commerceI18n.t("commerce:m423e7a5117"), row => row.cash.averagePaymentAmount, true], [commerceI18n.t("commerce:md5031c7e83"), row => row.bookings.bookingCount, true], [commerceI18n.t("commerce:mdfce8e3495"), row => row.bookings.originalAmount, true], [commerceI18n.t("commerce:m128c4477c3"), row => row.bookings.discountAmount, true], [commerceI18n.t("commerce:m884ed790fa"), row => row.bookings.finalAmount, true], [commerceI18n.t("commerce:mb4fe79d789"), row => row.services.completedCount, true], [commerceI18n.t("commerce:mc836149469"), row => row.services.uncollectedAmount, true]];
function csvText(value) {
  const text = String(value);
  // Quoting is CSV escaping. A leading apostrophe separately neutralizes formula cells.
  const safe = /^[\s\u0000-\u001f\u007f]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function makeRevenueCsv(series) {
  const headers = columns().map(([label]) => csvText(label));
  const rows = series.map(row => columns().map(([, select, numeric]) => {
    const value = select(row);
    // Only validate integer literals as numeric fields. A signed total is not a formula.
    return numeric && typeof value === "string" && /^-?(0|[1-9]\d*)$/.test(value) ? value : csvText(value);
  }));
  return "\uFEFF" + [headers, ...rows].map(row => row.join(",")).join("\r\n") + "\r\n";
}
export function downloadRevenueCsv({
  range,
  series
}) {
  const csv = new Blob([makeRevenueCsv(series)], {
    type: "text/csv;charset=utf-8"
  });
  const url = URL.createObjectURL(csv);
  const link = document.createElement("a");
  link.href = url;
  link.download = "cloudstay-thuc-thu-mock-" + range.from + "-to-" + range.to + ".csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
