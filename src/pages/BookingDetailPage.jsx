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
import { addDays, calculateNights, formatCurrency, formatDateVN, todayISO, validateStay } from '../utils/date'
import AvailabilityCalendar from '../components/rooms/AvailabilityCalendar'
import '../styles/booking-detail.css'
import '../styles/booking-actions.css'

export default function BookingDetailPage() {
  const { bookingId } = useParams()
  const [booking, setBooking] = useState(null)
  const [payment, setPayment] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [reason, setReason] = useState('')
  const [dates, setDates] = useState({ checkIn: '', checkOut: '' })
  const [calendar, setCalendar] = useState({ status: 'idle', dates: [] })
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
  const nights = calculateNights(dates.checkIn, dates.checkOut)
  const nextTotal = nights * Number(booking.nightlyRate ?? (Number(booking.totalPrice) / Math.max(1, Number(booking.nights))))
  const dateErrors = validateStay({ ...dates, guests: booking.guests })
  const sameDates = dates.checkIn === booking.checkInDate && dates.checkOut === booking.checkOutDate
  const paidNightChange = paymentSucceeded && nights !== Number(booking.nights)
  const conflictsWithUnavailableDate = (calendar.dates ?? []).some((date) => date >= dates.checkIn && date < dates.checkOut)
  const canReschedule = booking.canReschedule ?? booking.canCancel

  const openReschedule = async () => {
    setDates({ checkIn: booking.checkInDate, checkOut: booking.checkOutDate })
    setDialog('reschedule'); setActionError(''); setCalendar({ status: 'loading', dates: [] })
    try {
      const result = await api.rooms.unavailableDates(booking.room?.id ?? booking.roomId, { from: todayISO(), to: addDays(todayISO(), 90) })
      setCalendar({ status: 'success', dates: result?.unavailableDates ?? [] })
    } catch { setCalendar({ status: 'error', dates: [] }) }
  }

  const submitAction = async (event) => {
    event.preventDefault(); setBusy(true); setActionError('')
    try {
      const result = dialog === 'cancel'
        ? await api.bookings.cancelMine(booking.id, { reason: reason.trim() || undefined })
        : await api.bookings.reschedule(booking.id, dates)
      setBooking((current) => ({ ...current, ...result }))
      setDialog(''); setReason('')
      showToast(dialog === 'cancel' ? 'Đã hủy đặt phòng.' : 'Đã cập nhật ngày lưu trú.')
    } catch (actionFailure) {
      const code = actionFailure?.code
      const known = {
        CANCELLATION_WINDOW_PASSED: 'Đã qua hạn hủy: muộn hơn 14:00 ngày trước ngày nhận phòng.',
        PAID_BOOKING_CANNOT_CANCEL: 'Đơn đã thanh toán không thể hủy trực tuyến.',
        STAY_ALREADY_ACTIVE: 'Không thể thay đổi đơn khi kỳ lưu trú đã bắt đầu.',
        RESCHEDULE_WINDOW_PASSED: 'Đã qua hạn đổi lịch: muộn hơn 14:00 ngày trước ngày nhận phòng.',
        RESCHEDULE_REQUIRES_PAYMENT_ADJUSTMENT: 'Đổi số đêm sẽ làm thay đổi tiền đã thanh toán. Vui lòng liên hệ hỗ trợ.',
        PAYMENT_IN_PROGRESS: 'Thanh toán đang được xử lý. Vui lòng thử lại sau.',
        ROOM_UNAVAILABLE: 'Phòng không còn trống trong khoảng ngày đã chọn.',
      }
      setActionError(known[code] || getErrorMessage(actionFailure, 'Không thể thực hiện thao tác. Vui lòng thử lại.'))
    } finally { setBusy(false) }
  }

  return (
    <div className="page page--soft booking-detail-page">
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

          {booking.status === 'confirmed' && <div className="booking-detail-actions">
            {booking.canCancel && <button className="button button--outline" type="button" onClick={() => { setDialog('cancel'); setActionError('') }}>Hủy đặt phòng</button>}
            {canReschedule && <button className="button button--outline" type="button" onClick={openReschedule}>Đổi lịch</button>}
            {!booking.canCancel && <p className="inline-notice">{paymentSucceeded ? 'Đơn đã thanh toán nên không thể hủy trực tuyến; bạn có thể đổi ngày nếu giữ nguyên số đêm.' : booking.stayStatus === 'CHECKED_IN' || booking.stayStatus === 'CHECKED_OUT' ? 'Không thể thay đổi đơn khi kỳ lưu trú đã bắt đầu hoặc kết thúc.' : 'Đã qua hạn hủy: cần hủy trước 14:00 ngày trước khi nhận phòng.'}</p>}
            {!canReschedule && booking.canCancel && <p className="inline-notice">Không thể đổi lịch khi kỳ lưu trú đã bắt đầu hoặc kết thúc.</p>}
          </div>}

          {paymentSucceeded && <section className="booking-receipt" aria-labelledby="receipt-title"><h2 id="receipt-title">Biên nhận thanh toán</h2><dl><div><dt>Số tiền</dt><dd>{formatCurrency(payment?.amount ?? booking.totalPrice)}</dd></div><div><dt>Phương thức</dt><dd>{method || 'Chưa có thông tin'}</dd></div><div><dt>Thời điểm thanh toán</dt><dd>{payment?.paidAt ? new Date(payment.paidAt).toLocaleString('vi-VN') : 'Chưa có thông tin'}</dd></div><div><dt>Mã giao dịch</dt><dd>{payment?.providerTransactionId || 'Chưa có thông tin'}</dd></div></dl></section>}
          <section className="booking-invoice" aria-label="Hóa đơn">{invoiceUrl ? <a className="button button--outline" href={invoiceUrl} target="_blank" rel="noreferrer">Xem hóa đơn</a> : <p>Thông tin hóa đơn sẽ hiển thị khi được cung cấp.</p>}</section>
        </section>
      </div>
      {dialog && <div className="modal-backdrop" role="presentation"><section className="admin-modal booking-action-modal" role="dialog" aria-modal="true" aria-labelledby="booking-action-title">
        <form onSubmit={submitAction}>
          <h2 id="booking-action-title">{dialog === 'cancel' ? 'Hủy đặt phòng' : 'Đổi lịch lưu trú'}</h2>
          {actionError && <p role="alert" className="form-alert form-alert--error">{actionError}</p>}
          {dialog === 'cancel' ? <label>Lý do hủy (không bắt buộc)<textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} /></label> : <>
            <label>Ngày nhận phòng<input type="date" min={todayISO()} value={dates.checkIn} onChange={(event) => setDates((current) => ({ ...current, checkIn: event.target.value }))} /></label>
            <label>Ngày trả phòng<input type="date" min={dates.checkIn || todayISO()} value={dates.checkOut} onChange={(event) => setDates((current) => ({ ...current, checkOut: event.target.value }))} /></label>
            {dateErrors.checkIn && <p role="alert">{dateErrors.checkIn}</p>}{dateErrors.checkOut && <p role="alert">{dateErrors.checkOut}</p>}
            <p>{nights} đêm · Dự kiến {formatCurrency(nextTotal)}{paidNightChange ? ' · Số đêm thay đổi cần điều chỉnh thanh toán qua hỗ trợ.' : ''}</p>
            {sameDates && <p>Chọn khoảng ngày mới để tiếp tục.</p>}
            {conflictsWithUnavailableDate && <p role="alert">Phòng đã kín trong khoảng ngày đang chọn.</p>}
            <AvailabilityCalendar status={calendar.status} unavailableDates={(calendar.dates || []).filter((date) => date < booking.checkInDate || date >= booking.checkOutDate)} from={todayISO()} to={addDays(todayISO(), 90)} today={todayISO()} checkIn={dates.checkIn} checkOut={dates.checkOut} onRetry={openReschedule} />
          </>}
          <div className="booking-detail-actions"><button className="button button--outline" type="button" disabled={busy} onClick={() => setDialog('')}>Đóng</button><button className="button button--copper" type="submit" disabled={busy || (dialog === 'reschedule' && (Object.keys(dateErrors).length > 0 || sameDates || paidNightChange || conflictsWithUnavailableDate || calendar.status === 'loading'))}>{busy ? 'Đang xử lý…' : 'Xác nhận'}</button></div>
        </form>
      </section></div>}
    </div>
  )
}
