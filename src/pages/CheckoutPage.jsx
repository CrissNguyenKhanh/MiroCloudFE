import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, isMockMode } from '../api'
import { getErrorMessage } from '../api/errors'
import PriceSummary from '../components/bookings/PriceSummary'
import { ErrorState, FieldError, LoadingState } from '../components/common/States'
import RoomVisual from '../components/rooms/RoomVisual'
import { useAuth } from '../contexts/AuthContext'
import { bookingSubmissionState, createIdempotencyIntent } from '../utils/booking'
import { formatDateVN, getDefaultStayRange, validateStay } from '../utils/date'
import '../styles/checkout-wizard.css'

function readGuests(value) {
  if (value === null || value === '') return 2
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function readStep(value) {
  const step = Number(value)
  return Number.isInteger(step) && step >= 1 && step <= 3 ? step : 1
}

const steps = ['Ngày và khách', 'Xác nhận giá', 'Đặt phòng']

export default function CheckoutPage() {
  const { roomId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const defaults = getDefaultStayRange()
  const paramsKey = searchParams.toString()
  const stay = useMemo(() => ({
    checkIn: searchParams.get('checkIn') || defaults.checkIn,
    checkOut: searchParams.get('checkOut') || defaults.checkOut,
    guests: readGuests(searchParams.get('guests')),
  }), [paramsKey, defaults.checkIn, defaults.checkOut])
  const step = readStep(searchParams.get('step'))
  const [room, setRoom] = useState(null)
  const [status, setStatus] = useState('loading')
  const [requestStatus, setRequestStatus] = useState('idle')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [specialRequests, setSpecialRequests] = useState('')
  const [acceptPolicy, setAcceptPolicy] = useState(false)
  const previousStayRef = useRef(`${stay.checkIn}|${stay.checkOut}|${stay.guests}`)
  const intentRef = useRef(null)
  const inFlightRef = useRef(false)
  const submittedRef = useRef(false)
  const loadRequestRef = useRef(0)
  const { user } = useAuth()
  const navigate = useNavigate()

  const bookingIntent = useMemo(() => ({
    roomId,
    checkInDate: stay.checkIn,
    checkOutDate: stay.checkOut,
    guests: stay.guests,
    ...(isMockMode && specialRequests.trim() ? { specialRequests: specialRequests.trim() } : {}),
  }), [roomId, stay.checkIn, stay.checkOut, stay.guests, specialRequests])
  intentRef.current = createIdempotencyIntent(intentRef.current, bookingIntent)

  const loadRoom = useCallback(async () => {
    const requestId = ++loadRequestRef.current
    setStatus('loading')
    setError('')
    try {
      const result = await api.rooms.getById(roomId, { checkIn: stay.checkIn, checkOut: stay.checkOut })
      if (requestId !== loadRequestRef.current) return
      setRoom(result)
      setStatus('success')
    } catch (loadError) {
      if (requestId !== loadRequestRef.current) return
      setError(getErrorMessage(loadError))
      setStatus('error')
    }
  }, [roomId, stay.checkIn, stay.checkOut])

  useEffect(() => {
    loadRoom()
    return () => { loadRequestRef.current += 1 }
  }, [loadRoom])

  const stayFingerprint = `${stay.checkIn}|${stay.checkOut}|${stay.guests}`
  useEffect(() => {
    if (previousStayRef.current === stayFingerprint) return
    previousStayRef.current = stayFingerprint
    setAcceptPolicy(false)
    setFieldErrors({})
  }, [stayFingerprint])

  const updateQuery = (changes, { replace = true } = {}) => {
    const next = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([key, value]) => next.set(key, String(value)))
    setSearchParams(next, { replace })
  }

  const stayErrors = room ? validateStay({ ...stay, maxGuests: Math.min(Number(room.capacity) || 20, 20) }) : {}
  const unavailable = room?.stay?.available === false || room?.isBookable === false
  const query = new URLSearchParams({ checkIn: stay.checkIn, checkOut: stay.checkOut, guests: String(stay.guests) }).toString()

  useEffect(() => {
    if (status !== 'success' || step === 1) return
    if (Object.keys(stayErrors).length || unavailable) {
      setFieldErrors({ ...stayErrors, ...(unavailable ? { availability: 'Phòng không còn trống trong khoảng ngày đã chọn.' } : {}) })
      const next = new URLSearchParams(searchParams)
      next.set('step', '1')
      setSearchParams(next, { replace: true })
      return
    }
    if (step === 3 && !acceptPolicy) {
      const next = new URLSearchParams(searchParams)
      next.set('step', '2')
      setSearchParams(next, { replace: true })
      setFieldErrors({ policy: 'Vui lòng xác nhận thông tin và chính sách hủy trước khi đặt phòng.' })
    }
  }, [status, step, stayFingerprint, unavailable, acceptPolicy, paramsKey])

  const continueFromStay = () => {
    setFieldErrors(stayErrors)
    if (Object.keys(stayErrors).length || unavailable) {
      if (unavailable) setFieldErrors((current) => ({ ...current, availability: 'Phòng không còn trống trong khoảng ngày đã chọn.' }))
      return
    }
    updateQuery({ step: 2 })
  }

  const continueToBooking = () => {
    if (!acceptPolicy) {
      setFieldErrors({ policy: 'Bạn cần xác nhận thông tin và chính sách hủy.' })
      return
    }
    setFieldErrors({})
    updateQuery({ step: 3 })
  }

  const submit = async (event) => {
    event.preventDefault()
    if (inFlightRef.current || submittedRef.current) return
    const nextErrors = room ? validateStay({ ...stay, maxGuests: Math.min(Number(room.capacity) || 20, 20) }) : { checkIn: 'Vui lòng kiểm tra lại ngày lưu trú.' }
    if (unavailable) nextErrors.availability = 'Phòng không còn trống trong khoảng ngày đã chọn.'
    if (!acceptPolicy) nextErrors.policy = 'Bạn cần xác nhận thông tin và chính sách hủy.'
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      const next = new URLSearchParams(searchParams)
      next.set('step', unavailable || Object.keys(nextErrors).some((key) => key !== 'policy') ? '1' : '2')
      setSearchParams(next, { replace: true })
      return
    }
    inFlightRef.current = true
    setRequestStatus('submitting')
    setError('')
    try {
      const booking = await api.bookings.create(bookingIntent, { idempotencyKey: intentRef.current.key })
      submittedRef.current = true
      setRequestStatus('success')
      navigate(`/booking/success/${booking.id}`, { replace: true, state: { booking } })
    } catch (submitError) {
      setRequestStatus(bookingSubmissionState(submitError))
      setError(getErrorMessage(submitError))
    } finally {
      inFlightRef.current = false
    }
  }

  if (status === 'loading' && !room) return <div className="page-state-wrap"><LoadingState label="Đang chuẩn bị thông tin đặt phòng…" /></div>
  if (status === 'error' && !room) return <div className="page-state-wrap"><ErrorState message={error} onRetry={loadRoom} /></div>

  const hasSubmissionError = ['error', 'unavailable', 'key-reused', 'uncertain'].includes(requestStatus)
  const errorTitle = { unavailable: 'Phòng không còn trống', 'key-reused': 'Yêu cầu không khớp khóa xác nhận', uncertain: 'Chưa xác định kết quả đặt phòng', error: 'Chưa thể xác nhận đặt phòng' }[requestStatus]

  return (
    <div className="page page--soft checkout-page">
      <div className="container checkout-page__header">
        <Link to={`/rooms/${room.id}?${query}`}><ArrowLeft size={17} /> Quay lại phòng</Link>
        <span><LockKeyhole size={16} /> Xác nhận an toàn</span>
      </div>
      <div className="container checkout-layout">
        <section className="checkout-main">
          <span className="eyebrow">Hoàn tất đặt phòng</span>
          <h1>Đặt kỳ nghỉ của bạn</h1>
          <ol className="checkout-steps" aria-label="Các bước đặt phòng">
            {steps.map((label, index) => <li key={label} aria-current={step === index + 1 ? 'step' : undefined} className={step === index + 1 ? 'checkout-steps__item checkout-steps__item--current' : 'checkout-steps__item'}><span>{index + 1}</span>{label}</li>)}
          </ol>

          {step === 1 && <section className="checkout-section" aria-labelledby="checkout-stay-title">
            <h2 id="checkout-stay-title">Ngày và khách</h2>
            {status === 'loading' && <p className="inline-notice" role="status">Đang kiểm tra phòng trống…</p>}
            <label>Ngày nhận phòng<input aria-label="Ngày nhận phòng" type="date" value={stay.checkIn} onChange={(event) => updateQuery({ checkIn: event.target.value })} /></label>
            <FieldError>{fieldErrors.checkIn}</FieldError>
            <label>Ngày trả phòng<input aria-label="Ngày trả phòng" type="date" value={stay.checkOut} onChange={(event) => updateQuery({ checkOut: event.target.value })} /></label>
            <FieldError>{fieldErrors.checkOut}</FieldError>
            <label>Số khách<input aria-label="Số khách" type="number" min="1" max={Math.min(Number(room.capacity) || 20, 20)} value={stay.guests} onChange={(event) => updateQuery({ guests: event.target.value || 0 })} /></label>
            <FieldError>{fieldErrors.guests}</FieldError>
            {unavailable && <div className="form-alert form-alert--error" role="alert">Phòng không còn trống trong khoảng ngày đã chọn. <Link className="text-link" to={`/rooms?${query}`}>Tìm phòng khác</Link></div>}
            {fieldErrors.availability && !unavailable && <p role="alert">{fieldErrors.availability}</p>}
            <button className="button button--copper" type="button" onClick={continueFromStay} disabled={status !== 'success'}>Tiếp tục</button>
          </section>}

          {step === 2 && <>
            <section className="checkout-section">
              <div className="checkout-section__heading"><UserRound /><div><h2>Thông tin khách</h2><p>Dùng thông tin từ tài khoản đang đăng nhập.</p></div></div>
              <div className="guest-summary"><span><small>Họ và tên</small><strong>{user?.fullName || 'Chưa cập nhật'}</strong></span><span><small>Email</small><strong>{user?.email || 'Chưa cập nhật'}</strong></span>{isMockMode && <span><small>Số điện thoại</small><strong>{user?.phone || 'Chưa cập nhật'}</strong></span>}</div>
            </section>
            <section className="checkout-section"><h2>Yêu cầu thêm</h2>{isMockMode ? <><label htmlFor="special-requests" className="input-label">Ghi chú cho khách sạn <span>(không bắt buộc)</span></label><textarea id="special-requests" rows="4" maxLength="300" value={specialRequests} onChange={(event) => setSpecialRequests(event.target.value)} placeholder="Ví dụ: phòng yên tĩnh, nôi em bé…" /><small className="character-count">{specialRequests.length}/300</small></> : <p className="inline-notice">Backend hiện chưa có trường lưu yêu cầu đặc biệt, nên giao diện không gửi dữ liệu này.</p>}</section>
            <label className="checkbox-field"><input type="checkbox" checked={acceptPolicy} onChange={(event) => { setAcceptPolicy(event.target.checked); setFieldErrors((current) => ({ ...current, policy: undefined })) }} /><span>Tôi xác nhận thông tin và đã đọc chính sách hủy của phòng.</span></label><FieldError>{fieldErrors.policy}</FieldError>
            <div className="checkout-actions"><button className="button button--outline" type="button" onClick={() => updateQuery({ step: 1 })}>Quay lại</button><button className="button button--copper" type="button" onClick={continueToBooking}>Tiếp tục</button></div>
          </>}

          {step === 3 && <>
            <section className="checkout-section"><h2>Xác nhận đặt phòng</h2><p>{user?.fullName || 'Khách hàng'} · {user?.email || ''}</p><p>{formatDateVN(stay.checkIn)} — {formatDateVN(stay.checkOut)} · {stay.guests} khách</p></section>
            {hasSubmissionError && <div className={`booking-error${requestStatus === 'unavailable' ? ' booking-error--conflict' : ''}`} role="alert"><AlertTriangle /><div><strong>{errorTitle}</strong><p>{error}</p>{requestStatus === 'unavailable' && <Link className="text-link" to={`/rooms?${query}`}>Tìm phòng khác</Link>}{requestStatus === 'key-reused' && <p className="booking-error__note">Hãy quay lại phòng và tạo ý định đặt phòng mới.</p>}{requestStatus === 'uncertain' && <p className="booking-error__note">Hãy kiểm tra <Link className="text-link" to="/bookings">đơn của tôi</Link>; khi thử lại, hệ thống giữ nguyên khóa chống trùng.</p>}{requestStatus === 'error' && <p className="booking-error__note">Bạn có thể thử lại cùng yêu cầu; hệ thống giữ nguyên khóa chống trùng.</p>}</div></div>}
            <div className="checkout-actions"><button className="button button--outline" type="button" onClick={() => updateQuery({ step: 2 })} disabled={requestStatus === 'submitting'}>Quay lại</button><button className="button button--copper" type="button" onClick={submit} disabled={requestStatus === 'submitting' || !acceptPolicy}>{requestStatus === 'submitting' ? 'Đang xác nhận…' : 'Xác nhận đặt phòng'}</button></div>
            <p className="secure-note"><ShieldCheck size={16} /> Thanh toán được thực hiện an toàn ở bước kết quả.</p>
          </>}
        </section>

        <aside className="checkout-summary"><RoomVisual room={room} /><div className="checkout-summary__room"><span className="eyebrow">Phòng {room.roomNumber || '—'}</span><h2>{room.name}</h2><p>{room.bed || 'Loại giường đang cập nhật'} · {room.capacity} khách</p></div><PriceSummary room={room} checkIn={stay.checkIn} checkOut={stay.checkOut} /></aside>
      </div>
    </div>
  )
}
