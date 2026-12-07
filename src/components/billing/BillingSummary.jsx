import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../../api";
import { ErrorState, LoadingState } from "../common/States";
import { formatCurrency } from "../../utils/date";
import "./billingSummary.css";

const statusLabels = { PAID: "Đã thanh toán", UNPAID: "Còn phải thanh toán", NOT_DUE: "Không có khoản phải thu" };

function MoneyRow({ label, amount, field }) {
  return <div className="billing-summary__amount"><dt>{label}</dt><dd data-billing={field}>{formatCurrency(amount)}</dd></div>;
}

export default function BillingSummary({ bookingId, staff = false, revision }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ loading: true });

  useEffect(() => {
    if (!api.bookingBilling) return undefined;
    let active = true;
    const read = staff ? api.bookingBilling.getStaff : api.bookingBilling.getOwn;
    setResult({ loading: true });
    read(bookingId).then(
      (summary) => { if (active) setResult({ summary }); },
      (error) => { if (active) setResult({ error: getErrorMessage(error) }); },
    );
    return () => { active = false; };
  }, [bookingId, staff, attempt, revision]);

  const retry = () => setAttempt((current) => current + 1);
  if (!api.bookingBilling) return <ErrorState message="Cần kết nối Booking Service để xem tổng kết chi phí." />;
  if (result.loading) return <LoadingState compact label="Đang tải tổng kết chi phí…" />;
  if (result.error) return <ErrorState title="Không thể tải tổng kết chi phí" message={result.error} onRetry={retry} />;

  const { room, services, totals } = result.summary;
  return (
    <div className="billing-summary">
      <section aria-label="Tiền phòng">
        <h3>Tiền phòng</h3>
        <p>{statusLabels[room.status]}</p>
        <dl>
          {room.discountAmount > 0 && <>
            <MoneyRow label="Giá phòng trước ưu đãi" amount={room.originalRoomAmount} field="room-original" />
            <MoneyRow label="Khoản giảm tiền phòng" amount={room.discountAmount} field="room-discount" />
          </>}
          <MoneyRow label={room.discountAmount > 0 ? "Giá phòng sau ưu đãi" : "Giá phòng lúc đặt"}
            amount={room.bookedAmount} field="room-booked" />
          <MoneyRow label="Phí phòng được tính" amount={room.chargedAmount} />
          {room.refundedAmount > 0 ? <>
            <MoneyRow label="Tiền phòng đã thu" amount={room.grossPaidAmount} field="room-gross" />
            <MoneyRow label="Tiền phòng đã hoàn" amount={room.refundedAmount} field="room-refunded" />
            <MoneyRow label="Tiền phòng thực thu" amount={room.netPaidAmount} field="room-paid" />
          </> : <MoneyRow label="Tiền phòng đã thanh toán" amount={room.paidAmount} field="room-paid" />}
          <MoneyRow label="Tiền phòng còn phải trả" amount={room.dueAmount} />
        </dl>
      </section>
      <section aria-label="Dịch vụ tính phí">
        <h3>Dịch vụ tính phí</h3>
        <p>{statusLabels[services.status]}</p>
        {services.items.length ? <ul className="billing-summary__items">
          {services.items.map((item) => <li key={item.id}>
            <div><strong>{item.serviceName}</strong><span>{item.quantity} × {formatCurrency(item.unitPrice)}</span></div>
            <strong>{formatCurrency(item.totalAmount)}</strong>
          </li>)}
        </ul> : <p>Chưa có dịch vụ hoàn thành.</p>}
        <dl>
          <MoneyRow label="Tổng phí dịch vụ" amount={services.chargedAmount} field="service-charge" />
          <MoneyRow label="Phí dịch vụ còn phải trả" amount={services.dueAmount} field="service-due" />
        </dl>
        {services.dueAmount > 0 && <p>Thanh toán MOCK tiền phòng chưa bao gồm phí dịch vụ.</p>}
      </section>
      <section aria-label="Tổng chi phí lưu trú">
        <h3>Tổng chi phí lưu trú</h3>
        <dl>
          <MoneyRow label="Tổng chi phí" amount={totals.chargedAmount} field="total-charge" />
          <MoneyRow label={room.refundedAmount > 0 ? "Thực thu" : "Đã thanh toán"} amount={totals.paidAmount} field="total-paid" />
          <MoneyRow label="Còn phải thanh toán" amount={totals.dueAmount} field="total-due" />
        </dl>
        <button className="button button--outline" type="button" onClick={retry}>Cập nhật chi phí</button>
      </section>
    </div>
  );
}
