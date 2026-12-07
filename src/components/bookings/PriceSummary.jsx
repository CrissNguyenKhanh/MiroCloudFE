import { formatCurrency, formatDateVN } from '../../utils/date'
import { calculateStayPrice } from '../../utils/booking'

export default function PriceSummary({ room, checkIn, checkOut, quote }) {
  const pricing = calculateStayPrice(room, checkIn, checkOut)
  return (
    <div className="price-summary">
      <div>
        <span>Nhận phòng</span>
        <strong>{formatDateVN(checkIn)}</strong>
      </div>
      <div>
        <span>Trả phòng</span>
        <strong>{formatDateVN(checkOut)}</strong>
      </div>
      {!quote && <div>
        <span>{formatCurrency(pricing.nightlyRate)} × {pricing.nights} đêm</span>
        <strong>{formatCurrency(pricing.total)}</strong>
      </div>}
      {quote && <>
        <div><span>Giá phòng ban đầu</span><strong data-pricing="original">{formatCurrency(Number(quote.pricing.originalAmount))}</strong></div>
        <div><span>Khoản giảm</span><strong data-pricing="discount">{formatCurrency(Number(quote.pricing.discountAmount))}</strong></div>
      </>}
      <div className="price-summary__total">
        <span>{quote ? "Tổng phải thanh toán" : "Tổng dự kiến"}</span>
        <strong data-pricing="final">{quote ? formatCurrency(Number(quote.pricing.finalAmount)) : pricing.formattedTotal}</strong>
      </div>
      {quote?.estimatedPoints != null && <p>Dự kiến {quote.estimatedPoints} điểm nếu Membership còn hoạt động khi thanh toán MOCK.</p>}
      <p>Giá cuối cùng được xác nhận bởi hệ thống khi đặt phòng.</p>
    </div>
  )
}
