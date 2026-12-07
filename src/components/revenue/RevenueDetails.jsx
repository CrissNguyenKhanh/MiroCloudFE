import {
  revenueAxisAmount, revenueBucketLabel, revenueCount, revenueMoney, revenueRangeLabel,
} from "./revenueFormat";

function Metric({ label, amount, note, kind }) {
  return (
    <div className={`revenue-metric revenue-metric--${kind}`}>
      <h2>{label}</h2>
      <strong>{revenueMoney(amount)}</strong>
      {note && <p>{note}</p>}
    </div>
  );
}

function CashSummary({ summary: { cash }, previous, comparison }) {
  const prior = previous.summary.cash;
  return (
    <section aria-label="Dòng tiền phòng MOCK">
      <div className="revenue-metrics">
        <Metric label="Tổng tiền thu" amount={cash.grossAmount} kind="gross"
          note={revenueCount(cash.paymentCount) + " payment thành công · TB " + revenueMoney(cash.averagePaymentAmount) + "/payment"} />
        <Metric label="Tổng tiền hoàn" amount={cash.refundedAmount} kind="refund"
          note={revenueCount(cash.refundCount) + " refund thành công"} />
        <Metric label="Thực thu MOCK" amount={cash.netAmount} kind="net" note="Tổng tiền thu − tổng tiền hoàn" />
      </div>
      <p className="revenue-comparison">
        Kỳ trước ({revenueRangeLabel(previous.range)}) · Thu <strong>{revenueMoney(prior.grossAmount)}</strong>
        {" · Hoàn "}<strong>{revenueMoney(prior.refundedAmount)}</strong>
        {" · Thực thu "}<strong>{revenueMoney(prior.netAmount)}</strong>
        {" · Chênh lệch "}<strong>{revenueMoney(comparison.netChangeAmount)}</strong>
        {comparison.netChangePercent === null
          ? " · Kỳ trước bằng 0, không tính % thay đổi"
          : " (" + comparison.netChangePercent.replace(".", ",") + "%)"}
      </p>
    </section>
  );
}

function RevenueChart({ series, granularity }) {
  let peak = 0n;
  for (const { cash } of series) {
    const gross = BigInt(cash.grossAmount);
    const refund = BigInt(cash.refundedAmount);
    if (gross > peak) peak = gross;
    if (refund > peak) peak = refund;
  }
  const scale = (amount) => peak === 0n ? "0%" : Number(BigInt(amount) * 10_000n / peak) / 100 + "%";
  const labelEvery = Math.ceil(series.length / 16);
  return (
    <figure className="revenue-panel revenue-chart" aria-labelledby="revenue-chart-title">
      <figcaption>
        <h2 id="revenue-chart-title">Thu và hoàn theo thời gian</h2>
        <p>Số tiền (VND) · {granularity === "day" ? "Theo ngày" : "Theo tháng"}</p>
      </figcaption>
      <div className="revenue-chart__layout">
        <div className="revenue-chart__axis" aria-hidden="true">
          <span title={revenueMoney(peak)}>{revenueAxisAmount(peak)}</span>
          <span>{revenueAxisAmount(peak / 2n)}</span>
          <span>0</span>
        </div>
        <div className="revenue-chart__scroll" role="region" tabIndex={0} aria-label="Biểu đồ tiền thu và hoàn. Số liệu đầy đủ ở bảng đối chiếu.">
          <div className="revenue-chart__columns" style={{ "--columns": series.length }}>
            {series.map((row, index) => (
              <div className="revenue-chart__column" key={row.from}>
                <div className="revenue-chart__bars" title={revenueRangeLabel(row) + " · Thu " + revenueMoney(row.cash.grossAmount)
                  + " · Hoàn " + revenueMoney(row.cash.refundedAmount) + " · Thực thu " + revenueMoney(row.cash.netAmount)}>
                  <span className="revenue-bar revenue-bar--gross" style={{ height: scale(row.cash.grossAmount) }} />
                  <span className="revenue-bar revenue-bar--refund" style={{ height: scale(row.cash.refundedAmount) }} />
                </div>
                <span className="revenue-chart__date" aria-hidden="true">
                  {index % labelEvery === 0 && revenueBucketLabel(row, granularity)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="revenue-chart__legend">
        <span className="revenue-legend--gross">Tiền thu</span>
        <span className="revenue-legend--refund">Tiền hoàn</span>
      </div>
    </figure>
  );
}

function OtherMetrics({ bookings, services }) {
  return (
    <div className="revenue-other">
      <section className="revenue-panel">
        <h2>Giá trị booking được tạo</h2>
        <p>{revenueCount(bookings.bookingCount)} booking tạo trong kỳ, gồm booking đã hủy.</p>
        <dl className="revenue-pricing">
          <div><dt>Trước ưu đãi</dt><dd>{revenueMoney(bookings.originalAmount)}</dd></div>
          <div><dt>Giảm giá</dt><dd>{revenueMoney(bookings.discountAmount)}</dd></div>
          <div><dt>Sau ưu đãi</dt><dd>{revenueMoney(bookings.finalAmount)}</dd></div>
        </dl>
      </section>
      <section className="revenue-panel">
        <h2>Phí dịch vụ phát sinh chưa thu</h2>
        <strong className="revenue-service-amount">{revenueMoney(services.uncollectedAmount)}</strong>
        <p>{revenueCount(services.completedCount)} đơn hoàn thành trong kỳ, theo thời điểm hoàn thành dịch vụ.</p>
      </section>
    </div>
  );
}

const tableColumns = [
  ["Tổng tiền thu", "grossAmount"], ["Tổng tiền hoàn", "refundedAmount"], ["Thực thu MOCK", "netAmount"],
  ["Số payment", "paymentCount"], ["Số refund", "refundCount"],
];

function Reconciliation({ series, granularity }) {
  return (
    <section className="revenue-panel" aria-labelledby="revenue-reconciliation">
      <h2 id="revenue-reconciliation">Bảng đối chiếu theo kỳ</h2>
      <p className="revenue-table__hint" id="revenue-table-hint">Cuộn bảng để xem thực thu và số giao dịch.</p>
      <div className="admin-table-wrap revenue-table" tabIndex={0} role="region"
        aria-labelledby="revenue-reconciliation" aria-describedby="revenue-table-hint">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">{granularity === "day" ? "Ngày" : "Tháng"}</th>
              {tableColumns.map(([label]) => <th scope="col" key={label}>{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {series.map((row) => (
              <tr key={row.from}>
                <th scope="row" title={revenueRangeLabel(row)}>{revenueBucketLabel(row, granularity)}</th>
                {tableColumns.map(([label, key]) => (
                  <td key={label}>{key.endsWith("Count") ? revenueCount(row.cash[key]) : revenueMoney(row.cash[key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function RevenueDetails({ report }) {
  const { summary, previous, comparison, series, granularity } = report;
  return <>
    <CashSummary summary={summary} previous={previous} comparison={comparison} />
    <RevenueChart series={series} granularity={granularity} />
    <OtherMetrics bookings={summary.bookings} services={summary.services} />
    <Reconciliation series={series} granularity={granularity} />
  </>;
}
