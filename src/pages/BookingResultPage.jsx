import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { CalendarCheck2, Check, Copy, Home, MapPin } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { api } from '../api'
import { getErrorMessage } from '../api/errors'
import { ErrorState, LoadingState } from '../components/common/States'
import RefundReceipt from '../components/payments/RefundReceipt'
import PaymentPanel from '../components/payments/PaymentPanel'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { formatCurrency, formatDateVN } from '../utils/date'

const BillingSummary = lazy(() => import('../components/billing/BillingSummary'))

export default function BookingResultPage() {
  const { bookingId } = useParams()
  const { user } = useAuth()
  return <BookingResult key={JSON.stringify([user?.id, bookingId])} bookingId={bookingId} userId={user?.id} />
}

function BookingResult({ bookingId, userId }) {
  const location = useLocation()
  const bookingFromCheckout = location.state?.booking
  const optimisticBooking = bookingFromCheckout?.id === bookingId && bookingFromCheckout?.userId === userId
    ? bookingFromCheckout : null
  const [booking, setBooking] = useState(optimisticBooking)
  const [showBilling, setShowBilling] = useState(false)
  const [status, setStatus] = useState(optimisticBooking ? 'refreshing' : 'loading')
  const [error, setError] = useState('')
  const { showToast } = useToast()
  const hasCurrentBooking = booking?.id === bookingId
  const generation = useRef(0)

  const loadBooking = useCallback(async () => {
    const request = ++generation.current
    setStatus((current) => current === 'success' || current === 'refreshing' ? 'refreshing' : 'loading')
    setError('')
    try {
      const next = await api.bookings.getById(bookingId)
      if (request !== generation.current) return
      setBooking((current) => current?.id === next.id && current.paymentStatus === 'succeeded'
        ? { ...next, paymentStatus: 'succeeded', canCancel: false } : next)
      setStatus('success')
    } catch (loadError) {
      if (request !== generation.current) return
      setError(getErrorMessage(loadError))
      setStatus(hasCurrentBooking ? 'stale' : 'error')
    }
  }, [bookingId, hasCurrentBooking])

  useEffect(() => {
    loadBooking()
    return () => { generation.current += 1 }
  }, [bookingId])

  const copyCode = async () => {
    await navigator.clipboard?.writeText(booking.code)
    showToast('Đã sao chép mã đặt phòng.')
  }

  if (status === 'error') return <div className="page-state-wrap"><ErrorState message={error} onRetry={loadBooking} /></div>
  if (status === 'loading' || !hasCurrentBooking) return <div className="page-state-wrap"><LoadingState label="Đang lấy kết quả đặt phòng…" /></div>

  const cancelled = booking.status === 'cancelled'
  return (
    <div className="page page--soft result-page">
      <section className="result-card">
        <div className="result-card__success"><Check /></div>
        <span className="eyebrow">{cancelled ? 'Booking đã hủy' : 'Đặt phòng thành công'}</span>
        <h1>{cancelled ? 'Đặt phòng đã được hủy.' : 'Kỳ nghỉ của bạn đã sẵn sàng.'}</h1>
        {!cancelled && <p>CloudStay đã ghi nhận booking. Thông báo có thể xuất hiện sau khi hệ thống xử lý outbox.</p>}
        {status === 'stale' && <p className="inline-notice inline-notice--warning">Chưa tải lại được dữ liệu mới nhất: {error}</p>}

        <div className="booking-code">
          <span>Mã đặt phòng</span>
          <strong>{booking.code}</strong>
          <button className="icon-button" type="button" onClick={copyCode} aria-label="Sao chép mã đặt phòng"><Copy size={18} /></button>
        </div>

        <div className="result-details">
          <div><CalendarCheck2 /><span><small>Thời gian</small><strong>{formatDateVN(booking.checkInDate)} — {formatDateVN(booking.checkOutDate)}</strong><small>{booking.nights} đêm · {booking.guests} khách</small></span></div>
          <div><Home /><span><small>Hạng phòng</small><strong>{booking.room?.name || booking.roomName || 'Thông tin phòng'}</strong><small>Phòng {booking.room?.roomNumber || booking.roomNumber || '—'}</small></span></div>
          <div><MapPin /><span><small>{cancelled ? 'Giá lúc đặt' : 'Tổng đã xác nhận'}</small><strong>{formatCurrency(booking.totalPrice)}</strong><small>Giá do booking backend trả về</small></span></div>
        </div>

        {booking.pricing && <section className="inline-notice" aria-label="Giá phòng sau ưu đãi">
          <strong>{booking.pricing.promotionName}</strong>
          <p>Giá gốc {formatCurrency(Number(booking.pricing.originalAmount))} · Giảm {formatCurrency(Number(booking.pricing.discountAmount))}
            {" "}· Giá cuối {formatCurrency(Number(booking.pricing.finalAmount))}</p>
        </section>}
        <PaymentPanel
          booking={booking}
          userId={userId}
          onPaymentChange={(changes) =>
            setBooking((current) => ({ ...current, ...changes }))
          }
        />

        {api.refunds && (cancelled || booking.paymentStatus === 'succeeded') && (
          <RefundReceipt bookingId={bookingId} revision={booking.status} />
        )}
        {api.bookingBilling && (
          <section className="booking-billing" aria-label="Tổng kết chi phí booking">
            <button className="button button--outline" type="button" aria-expanded={showBilling}
              onClick={() => setShowBilling((current) => !current)}>
              {showBilling ? "Ẩn tổng kết chi phí" : "Xem tổng kết chi phí"}
            </button>
            {showBilling && <Suspense fallback={<LoadingState compact label="Đang mở tổng kết chi phí…" />}>
              <BillingSummary bookingId={bookingId} revision={JSON.stringify([booking.paymentStatus, booking.status])} />
            </Suspense>}
          </section>
        )}

        <div className="result-card__actions">
          {api.invoices && booking.paymentStatus === "succeeded" && (
            <Link className="button button--outline" to={`/invoices?booking_id=${encodeURIComponent(bookingId)}`}>Xem chứng từ</Link>
          )}
          <Link className="button button--navy" to="/bookings">Xem đơn của tôi</Link>
          <Link className="button button--outline" to="/">Về trang chủ</Link>
        </div>
      </section>
    </div>
  )
}
