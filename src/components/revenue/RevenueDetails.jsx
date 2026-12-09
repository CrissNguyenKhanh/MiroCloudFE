import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { revenueAxisAmount, revenueBucketLabel, revenueCount, revenueMoney, revenueRangeLabel } from "./revenueFormat";
function Metric({
  label,
  amount,
  note,
  kind
}) {
  useCommerceTranslation("commerce");
  return <div className={`revenue-metric revenue-metric--${kind}`}>
      <h2>{label}</h2>
      <strong>{revenueMoney(amount)}</strong>
      {note && <p>{note}</p>}
    </div>;
}
function CashSummary({
  summary: {
    cash
  },
  previous,
  comparison
}) {
  useCommerceTranslation("commerce");
  const prior = previous.summary.cash;
  return <section aria-label={commerceI18n.t("commerce:m995e7dbe81")}>
      <div className="revenue-metrics">
        <Metric label={commerceI18n.t("commerce:m9d7efa05b2")} amount={cash.grossAmount} kind="gross" note={commerceI18n.t("commerce:revenueCopy.paymentNote", { count: revenueCount(cash.paymentCount), amount: revenueMoney(cash.averagePaymentAmount) })} />
        <Metric label={commerceI18n.t("commerce:mcb5527cf9e")} amount={cash.refundedAmount} kind="refund" note={commerceI18n.t("commerce:revenueCopy.refundNote", { count: revenueCount(cash.refundCount) })} />
        <Metric label={commerceI18n.t("commerce:m5249ef6ef8")} amount={cash.netAmount} kind="net" note={commerceI18n.t("commerce:m65501d2440")} />
      </div>
      <p className="revenue-comparison">{commerceI18n.t("commerce:revenueCopy.previous", { range: revenueRangeLabel(previous.range) })}{" "}<strong>{revenueMoney(prior.grossAmount)}</strong>
        {commerceI18n.t("commerce:m309ce1d758")}<strong>{revenueMoney(prior.refundedAmount)}</strong>
        {commerceI18n.t("commerce:m521ea22e05")}<strong>{revenueMoney(prior.netAmount)}</strong>
        {commerceI18n.t("commerce:m6b23ce43f2")}<strong>{revenueMoney(comparison.netChangeAmount)}</strong>
        {comparison.netChangePercent === null ? commerceI18n.t("commerce:m429bd8c1a6") : " (" + ((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? comparison.netChangePercent : comparison.netChangePercent.replace(".", ",")) + "%)"}
      </p>
    </section>;
}
function RevenueChart({
  series,
  granularity
}) {
  useCommerceTranslation("commerce");
  let peak = 0n;
  for (const {
    cash
  } of series) {
    const gross = BigInt(cash.grossAmount);
    const refund = BigInt(cash.refundedAmount);
    if (gross > peak) peak = gross;
    if (refund > peak) peak = refund;
  }
  const scale = amount => peak === 0n ? "0%" : Number(BigInt(amount) * 10_000n / peak) / 100 + "%";
  const labelEvery = Math.ceil(series.length / 16);
  return <figure className="revenue-panel revenue-chart" aria-labelledby="revenue-chart-title">
      <figcaption>
        <h2 id="revenue-chart-title">{commerceI18n.t("commerce:m58f81e417e")}</h2>
        <p>{commerceI18n.t("commerce:mb64a4e5922")}{" "}{granularity === "day" ? commerceI18n.t("commerce:md9284eb599") : commerceI18n.t("commerce:m2acc5757cf")}</p>
      </figcaption>
      <div className="revenue-chart__layout">
        <div className="revenue-chart__axis" aria-hidden="true">
          <span title={revenueMoney(peak)}>{revenueAxisAmount(peak)}</span>
          <span>{revenueAxisAmount(peak / 2n)}</span>
          <span>0</span>
        </div>
        <div className="revenue-chart__scroll" role="region" tabIndex={0} aria-label={commerceI18n.t("commerce:mc3aec2178d")}>
          <div className="revenue-chart__columns" style={{
          "--columns": series.length
        }}>
            {series.map((row, index) => <div className="revenue-chart__column" key={row.from}>
                <div className="revenue-chart__bars" title={revenueRangeLabel(row) + " · " + commerceI18n.t("commerce:revenueCopy.collected") + " " + revenueMoney(row.cash.grossAmount) + commerceI18n.t("commerce:m309ce1d758") + revenueMoney(row.cash.refundedAmount) + commerceI18n.t("commerce:m521ea22e05") + revenueMoney(row.cash.netAmount)}>
                  <span className="revenue-bar revenue-bar--gross" style={{
                height: scale(row.cash.grossAmount)
              }} />
                  <span className="revenue-bar revenue-bar--refund" style={{
                height: scale(row.cash.refundedAmount)
              }} />
                </div>
                <span className="revenue-chart__date" aria-hidden="true">
                  {index % labelEvery === 0 && revenueBucketLabel(row, granularity)}
                </span>
              </div>)}
          </div>
        </div>
      </div>
      <div className="revenue-chart__legend">
        <span className="revenue-legend--gross">{commerceI18n.t("commerce:m74ec3346c7")}</span>
        <span className="revenue-legend--refund">{commerceI18n.t("commerce:m71f308c557")}</span>
      </div>
    </figure>;
}
function OtherMetrics({
  bookings,
  services
}) {
  useCommerceTranslation("commerce");
  return <div className="revenue-other">
      <section className="revenue-panel">
        <h2>{commerceI18n.t("commerce:m3cdb8f904c")}</h2>
        <p>{revenueCount(bookings.bookingCount)}{" "}{commerceI18n.t("commerce:mf33850ad0a")}</p>
        <dl className="revenue-pricing">
          <div><dt>{commerceI18n.t("commerce:m0dda98e9d9")}</dt><dd>{revenueMoney(bookings.originalAmount)}</dd></div>
          <div><dt>{commerceI18n.t("commerce:mdc1ca2512b")}</dt><dd>{revenueMoney(bookings.discountAmount)}</dd></div>
          <div><dt>{commerceI18n.t("commerce:m6cf39c1e35")}</dt><dd>{revenueMoney(bookings.finalAmount)}</dd></div>
        </dl>
      </section>
      <section className="revenue-panel">
        <h2>{commerceI18n.t("commerce:m9181fb0567")}</h2>
        <strong className="revenue-service-amount">{revenueMoney(services.uncollectedAmount)}</strong>
        <p>{revenueCount(services.completedCount)}{" "}{commerceI18n.t("commerce:m04645ef2f0")}</p>
      </section>
    </div>;
}
const tableColumns = () => [[commerceI18n.t("commerce:m9d7efa05b2"), "grossAmount"], [commerceI18n.t("commerce:mcb5527cf9e"), "refundedAmount"], [commerceI18n.t("commerce:m5249ef6ef8"), "netAmount"], [commerceI18n.t("commerce:ma028eed8a9"), "paymentCount"], [commerceI18n.t("commerce:m123c6ffc01"), "refundCount"]];
function Reconciliation({
  series,
  granularity
}) {
  useCommerceTranslation("commerce");
  return <section className="revenue-panel" aria-labelledby="revenue-reconciliation">
      <h2 id="revenue-reconciliation">{commerceI18n.t("commerce:ma95f8b7506")}</h2>
      <p className="revenue-table__hint" id="revenue-table-hint">{commerceI18n.t("commerce:m7d73577dd3")}</p>
      <div className="admin-table-wrap revenue-table" tabIndex={0} role="region" aria-labelledby="revenue-reconciliation" aria-describedby="revenue-table-hint">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">{granularity === "day" ? commerceI18n.t("commerce:m368c457574") : commerceI18n.t("commerce:m0e2b309955")}</th>
              {tableColumns().map(([label]) => <th scope="col" key={label}>{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {series.map(row => <tr key={row.from}>
                <th scope="row" title={revenueRangeLabel(row)}>{revenueBucketLabel(row, granularity)}</th>
                {tableColumns().map(([label, key]) => <td key={label}>{key.endsWith("Count") ? revenueCount(row.cash[key]) : revenueMoney(row.cash[key])}</td>)}
              </tr>)}
          </tbody>
        </table>
      </div>
    </section>;
}
export default function RevenueDetails({
  report
}) {
  useCommerceTranslation("commerce");
  const {
    summary,
    previous,
    comparison,
    series,
    granularity
  } = report;
  return <>
    <CashSummary summary={summary} previous={previous} comparison={comparison} />
    <RevenueChart series={series} granularity={granularity} />
    <OtherMetrics bookings={summary.bookings} services={summary.services} />
    <Reconciliation series={series} granularity={granularity} />
  </>;
}
