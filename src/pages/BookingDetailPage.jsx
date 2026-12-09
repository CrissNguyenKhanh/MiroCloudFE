import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, Copy, Home, Users } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { getErrorMessage } from '../api/errors'
import { ErrorState, LoadingState } from '../components/common/States'
import StatusBadge from '../components/common/StatusBadge'
import PaymentStatusBadge from '../components/payments/PaymentStatusBadge'
import PaymentPanel from '../components/payments/PaymentPanel'
import { useToast } from '../contexts/ToastContext'
import { formatCurrency, formatDateVN } from '../utils/date'
import '../styles/booking-detail.css'

export default function BookingDetailPage() {
  const { bookingId } = useParams()
  const [booking, setBooking] = useState(null)
  const [payment, setPayment] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const { showToast } = useToast()

  const loadBooking = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const result = await api.bookings.getById(bookingId)
      setBooking(result)
      setStatus('success')
    } catch (loadError) {
      setError(getErrorMessage(loadError))
      setStatus(loadError?.status === 404 || loadError?.code === 'BOOKING_NOT_FOUND' ? 'not-found' : 'error')
    }
  }, [bookingId])

  useEffect(() => { loadBooking() }, [loadBooking])

  const copyCode = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(booking.code)
      showToast('Đã sao chép mã đặt phòng.')
    } catch {
      showToast('Không thể sao chép mã đặt phòng trên thiết bị này.', 'error')
    }
  }

  if (status === 'loading') return <div className="page-state-wrap"><LoadingState label="Đang tải chi tiết đặt phòng…" /></div>
  if (status === 'not-found') return <div className="page-state-wrap"><section className="state-card"><h1>Không tìm thấy đơn đặt phòng</h1><p>Đơn không tồn tại hoặc bạn không có quyền xem thông tin này.</p><Link className="button button--navy" to="/bookings">Về đơn đặt phòng</Link></section></div>
  if (status === 'error') return <div className="page-state-wrap"><ErrorState message={error} onRetry={loadBooking} /><p><Link className="text-link" to="/bookings">Về đơn đặt phòng</Link></p></div>

  const invoiceUrl = payment?.invoiceUrl ?? payment?.invoiceLink ?? booking.invoiceUrl ?? booking.invoiceLink
  const paymentSucceeded = (payment?.status ?? booking.paymentStatus) === 'succeeded'
  const method = payment?.method ?? payment?.paymentMethod ?? payment?.provider

  return (
    <main className="page page--soft booking-detail-page">
      <div className="container">
        <Link className="text-link" to="/bookings">← Đơn đặt phòng</Link>
        <section className="result-card booking-detail-card">
          <span className="eyebrow">Chi tiết kỳ nghỉ</span>
          <h1>Thông tin đặt phòng</h1>
          <div className="booking-code">
            <span>Mã đặt phòng</span><strong>{booking.code || booking.id}</strong>
            <button className="icon-button" type="button" onClick={copyCode} aria-label="Sao chép mã đặt phòng"><Copy size={18} /></button>
          </div>
          <div className="result-details">
            <div><CalendarDays /><span><small>Nhận phòng — Trả phòng</small><strong>{formatDateVN(booking.checkInDate)} — {formatDateVN(booking.checkOutDate)}</strong><small>{booking.nights} đêm</small></span></div>
            <div><Users /><span><small>Số khách</small><strong>{booking.guests} khách</strong></span></div>
            <div><Home /><span><small>Phòng</small><strong>{booking.room?.name || booking.roomName || 'Thông tin phòng'}</strong><small>Phòng {booking.room?.roomNumber || booking.roomNumber || '—'}</small></span></div>
            <div><span><small>Tổng tiền</small><strong>{formatCurrency(booking.totalPrice)}</strong></span></div>
          </div>
          <div className="booking-detail-statuses" aria-label="Trạng thái đơn">
            <span>Đặt phòng <StatusBadge status={booking.status} /></span>
            {booking.stayStatus && <span>Lưu trú <StatusBadge status={booking.stayStatus === 'CHECKED_IN' ? 'confirmed' : booking.stayStatus === 'CHECKED_OUT' ? 'completed' : booking.stayStatus} label={booking.stayStatus === 'CHECKED_IN' ? 'Đang lưu trú' : booking.stayStatus === 'CHECKED_OUT' ? 'Đã trả phòng' : booking.stayStatus} /></span>}
            <span>Thanh toán <PaymentStatusBadge status={payment?.status ?? booking.paymentStatus} /></span>
          </div>

          <PaymentPanel booking={booking} onPaymentRecord={setPayment} onPaymentChange={(changes) => setBooking((current) => ({ ...current, ...changes }))} />

          {paymentSucceeded && <section className="booking-receipt" aria-labelledby="receipt-title"><h2 id="receipt-title">Biên nhận thanh toán</h2><dl><div><dt>Số tiền</dt><dd>{formatCurrency(payment?.amount ?? booking.totalPrice)}</dd></div><div><dt>Phương thức</dt><dd>{method || 'Chưa có thông tin'}</dd></div><div><dt>Thời điểm thanh toán</dt><dd>{payment?.paidAt ? new Date(payment.paidAt).toLocaleString('vi-VN') : 'Chưa có thông tin'}</dd></div><div><dt>Mã giao dịch</dt><dd>{payment?.providerTransactionId || 'Chưa có thông tin'}</dd></div></dl></section>}
          <section className="booking-invoice" aria-label="Hóa đơn">{invoiceUrl ? <a className="button button--outline" href={invoiceUrl} target="_blank" rel="noreferrer">Xem hóa đơn</a> : <p>Thông tin hóa đơn sẽ hiển thị khi được cung cấp.</p>}</section>
        </section>
      </div>
    </main>
  )
}
