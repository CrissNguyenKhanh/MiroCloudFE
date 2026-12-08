import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { formatDateVN, todayISO } from '../../utils/date'

const frontDeskRoles = ['RECEPTIONIST', 'MANAGER', 'ADMIN']

export default function OperationsFrontDeskPage() {
  const { user } = useAuth()
  const role = String(user?.role ?? '').toUpperCase()
  const [tab, setTab] = useState('arrivals')
  const [date, setDate] = useState(todayISO)
  const [search, setSearch] = useState('')
  const [arrivalStatus, setArrivalStatus] = useState('ALL')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [rows, setRows] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [checkInCode, setCheckInCode] = useState('')
  const [checkInBusy, setCheckInBusy] = useState(false)
  const [checkOutTarget, setCheckOutTarget] = useState(null)
  const [checkOutBusy, setCheckOutBusy] = useState(false)
  const [checkoutNotice, setCheckoutNotice] = useState('')
  const [walkInOpen, setWalkInOpen] = useState(false)
  const [walkInRooms, setWalkInRooms] = useState([])
  const [walkInBusy, setWalkInBusy] = useState(false)
  const [walkInForm, setWalkInForm] = useState({ roomId: '', checkInDate: todayISO(), checkOutDate: '', guests: 1, notes: '', checkInNow: false })
  const walkInIdempotencyKeyRef = useRef(null)
  const { showToast } = useToast()
  const dialogRef = useDialogAccessibility({ open: Boolean(selected || checkOutTarget || walkInOpen), onClose: () => { setSelected(null); setCheckOutTarget(null); setWalkInOpen(false) }, closeDisabled: checkOutBusy || walkInBusy })
  const requestIdRef = useRef(0)
  const currentViewRef = useRef(null)
  const currentViewKeyRef = useRef('')
  const currentView = { tab, date, search, arrivalStatus, overdueOnly }
  const currentViewKey = JSON.stringify(currentView)
  currentViewRef.current = currentView
  currentViewKeyRef.current = currentViewKey

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const queryKey = currentViewKeyRef.current
    const view = currentViewRef.current
    setLoading(true); setError('')
    try {
      const params = { date: view.date }
      if (view.search.trim()) params.search = view.search.trim()
      const result = view.tab === 'arrivals'
        ? await api.operations.getOperationsArrivals({ ...params, status: view.arrivalStatus })
        : await api.operations.getOperationsDepartures({ ...params, overdueOnly: view.overdueOnly })
      if (requestId !== requestIdRef.current || queryKey !== currentViewKeyRef.current) return
      setRows(result)
    } catch (reason) {
      if (requestId === requestIdRef.current && queryKey === currentViewKeyRef.current) {
        setError(getErrorMessage(reason, 'Không thể tải danh sách khách.'))
      }
    } finally {
      if (requestId === requestIdRef.current && queryKey === currentViewKeyRef.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    load()
    return () => { requestIdRef.current += 1 }
  }, [arrivalStatus, date, load, overdueOnly, search, tab])

  const submitCheckIn = async (event, bookingCode = checkInCode) => {
    event?.preventDefault()
    const code = bookingCode.trim()
    if (!code) return
    setCheckInBusy(true)
    try {
      const qrCode = code.toUpperCase().startsWith('CLOUDSTAY:') ? code : undefined
      await api.operations.checkInStay(qrCode ? { qrCode } : { bookingCode: code })
      setCheckInCode('')
      showToast('Đã check-in khách.')
      await load()
    } catch (reason) { showToast(getErrorMessage(reason, 'Không thể check-in booking.'), 'error') }
    finally { setCheckInBusy(false) }
  }

  const confirmCheckOut = async () => {
    if (!checkOutTarget) return
    setCheckOutBusy(true)
    try {
      const result = await api.operations.checkOutStay(checkOutTarget.stayId, {})
      setCheckoutNotice(`Đã check-out ${checkOutTarget.bookingCode}; đã tạo nhiệm vụ dọn phòng ${result.housekeepingTask?.id ?? ''}.`)
      showToast('Đã check-out và tạo nhiệm vụ dọn phòng.')
      setCheckOutTarget(null)
      await load()
    } catch (reason) { showToast(getErrorMessage(reason, 'Không thể check-out kỳ lưu trú.'), 'error') }
    finally { setCheckOutBusy(false) }
  }

  const openWalkIn = async () => {
    walkInIdempotencyKeyRef.current = null
    setWalkInOpen(true)
    try {
      const result = await api.operations.getOperationRooms()
      setWalkInRooms((result.rooms ?? []).filter((room) => room.status === 'ACTIVE'))
    } catch (reason) { showToast(getErrorMessage(reason, 'Không tải được danh sách phòng.'), 'error') }
  }
  const submitWalkIn = async (event) => {
    event.preventDefault(); setWalkInBusy(true)
    try {
      walkInIdempotencyKeyRef.current ??= globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
      const result = await api.operations.createWalkInBooking({ ...walkInForm, guests: Number(walkInForm.guests) }, { idempotencyKey: walkInIdempotencyKeyRef.current })
      showToast(`Đã tạo booking ${result.booking?.bookingCode ?? result.booking?.booking_code ?? ''}.`)
      walkInIdempotencyKeyRef.current = null
      setWalkInOpen(false); setWalkInForm({ roomId: '', checkInDate: todayISO(), checkOutDate: '', guests: 1, notes: '', checkInNow: false })
      await load()
    } catch (reason) { showToast(getErrorMessage(reason, 'Không thể tạo booking tại quầy.'), 'error') }
    finally { setWalkInBusy(false) }
  }
  const updateWalkInForm = (change) => {
    walkInIdempotencyKeyRef.current = null
    setWalkInForm((current) => ({ ...current, ...change }))
  }

  if (!frontDeskRoles.includes(role)) return <Navigate to="/forbidden" replace />
  return <div className="admin-page operations-front-desk">
    <div className="admin-page__header"><div><span className="eyebrow">VẬN HÀNH · LỄ TÂN</span><h1>Khách đến & trả phòng</h1><p>Danh sách check-in và các kỳ lưu trú đến hạn trả phòng.</p></div><button type="button" className="button button--primary" onClick={openWalkIn}>Đặt phòng tại quầy</button></div>
    <div className="operations-front-desk__tabs" role="tablist" aria-label="Danh sách lễ tân">
      <button type="button" role="tab" aria-selected={tab === 'arrivals'} onClick={() => setTab('arrivals')}>Khách sắp đến (N05)</button>
      <button type="button" role="tab" aria-selected={tab === 'departures'} onClick={() => setTab('departures')}>Khách sắp trả phòng (N06)</button>
    </div>
    {tab === 'arrivals' && <form className="operations-check-in" onSubmit={submitCheckIn}>
      <label htmlFor="operations-check-in-code">Check-in bằng mã booking / QR</label>
      <input id="operations-check-in-code" value={checkInCode} onChange={(event) => setCheckInCode(event.target.value)} placeholder="CS-… hoặc CLOUDSTAY:CS-…" />
      <button className="button button--primary" type="submit" disabled={checkInBusy || !checkInCode.trim()}>{checkInBusy ? 'Đang check-in…' : 'Check-in'}</button>
    </form>}
    {checkoutNotice && <p className="operations-checkout-notice" role="status">{checkoutNotice}</p>}
    <section className="operations-front-desk__filters" aria-label="Bộ lọc danh sách khách">
      <label>Ngày<input aria-label="Ngày vận hành" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label>Tìm booking hoặc phòng<input aria-label="Tìm theo mã booking hoặc số phòng" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="BK-… hoặc số phòng" /></label>
      {tab === 'arrivals' ? <label>Trạng thái check-in<select aria-label="Lọc trạng thái check-in" value={arrivalStatus} onChange={(event) => setArrivalStatus(event.target.value)}><option value="ALL">Tất cả</option><option value="PENDING_CHECKIN">Chờ check-in</option><option value="CHECKED_IN">Đã check-in</option></select></label>
        : <label className="operations-front-desk__checkbox"><input type="checkbox" checked={overdueOnly} onChange={(event) => setOverdueOnly(event.target.checked)} /> Chỉ hiện quá hạn</label>}
    </section>
    {error && <ErrorState message={error} onRetry={load} />}
    {loading && <LoadingState label="Đang tải danh sách khách…" />}
    {!loading && !error && rows.length === 0 && <EmptyState title={tab === 'arrivals' ? 'Không có khách sắp đến' : 'Không có khách cần trả phòng'} message="Thử đổi ngày hoặc bộ lọc để xem kết quả khác." />}
    {!loading && !error && rows.length > 0 && <div className="admin-table-wrap"><table className="admin-table operations-front-desk__table"><thead><tr><th>Booking</th><th>Phòng</th><th>Tầng</th><th>Nhận phòng</th><th>Trả phòng</th><th>Khách</th>{tab === 'arrivals' && <th>Sẵn sàng</th>}{tab === 'departures' && <th>Trạng thái</th>}<th>Chi tiết</th></tr></thead><tbody>
      {rows.map((row) => <tr key={tab === 'arrivals' ? row.bookingId : row.stayId}>
        <td><strong>{row.bookingCode}</strong></td><td>{row.roomNumber} · {row.roomName}</td><td>{row.floor ?? '—'}</td><td>{formatDateVN(row.checkInDate)}</td><td>{formatDateVN(row.checkOutDate)}</td><td>{row.guests}</td>
        {tab === 'arrivals' && <td><span className={`operations-ready operations-ready--${row.housekeepingStatus?.toLowerCase()}`}>{row.housekeepingStatus}</span><small className="operations-ready__maintenance">Bảo trì: {row.maintenanceStatus}</small></td>}
        {tab === 'departures' && <td>{row.isOverdue ? <span className="operations-overdue">Quá hạn</span> : 'Đến hạn hôm nay'}</td>}
        <td className="operations-front-desk__actions">
          <button type="button" className="button button--small button--outline" onClick={() => setSelected({ ...row, detailType: tab })}>Xem chi tiết</button>
          {tab === 'arrivals' && !row.stayId && <button type="button" className="button button--small button--primary" disabled={checkInBusy || row.housekeepingStatus === 'DIRTY' || row.housekeepingStatus === 'CLEANING' || row.maintenanceStatus === 'IN_PROGRESS'} onClick={(event) => submitCheckIn(event, row.bookingCode)}>Check-in</button>}
          {tab === 'departures' && <button type="button" className="button button--small button--primary" onClick={() => setCheckOutTarget(row)}>Check-out</button>}
        </td>
      </tr>)}
    </tbody></table></div>}
    {selected && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="front-desk-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label="Đóng chi tiết">×</button><span className="eyebrow">{selected.detailType === 'arrivals' ? 'CHI TIẾT BOOKING' : 'CHI TIẾT KỲ LƯU TRÚ'}</span><h2 id="front-desk-detail-title">{selected.bookingCode}</h2><dl><dt>Phòng</dt><dd>{selected.roomNumber} · {selected.roomName} · Tầng {selected.floor ?? '—'}</dd><dt>Nhận phòng</dt><dd>{formatDateVN(selected.checkInDate)}</dd><dt>Trả phòng</dt><dd>{formatDateVN(selected.checkOutDate)}</dd><dt>Số khách</dt><dd>{selected.guests}</dd>{selected.detailType === 'arrivals' ? <><dt>Trạng thái check-in</dt><dd>{selected.stayStatus === 'CHECKED_IN' ? 'Đã check-in' : 'Chờ check-in'}</dd><dt>Vệ sinh</dt><dd>{selected.housekeepingStatus}</dd><dt>Bảo trì</dt><dd>{selected.maintenanceStatus}</dd></> : <><dt>Check-in lúc</dt><dd>{selected.checkedInAt ? new Date(selected.checkedInAt).toLocaleString() : '—'}</dd><dt>Trạng thái</dt><dd>{selected.isOverdue ? 'Quá hạn' : 'Đến hạn hôm nay'}</dd></>}</dl></section></div>}
    {checkOutTarget && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !checkOutBusy) setCheckOutTarget(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="checkout-title"><button className="operations-detail__close" type="button" disabled={checkOutBusy} onClick={() => setCheckOutTarget(null)} aria-label="Đóng xác nhận check-out">×</button><span className="eyebrow">KẾT THÚC KỲ LƯU TRÚ</span><h2 id="checkout-title">Check-out {checkOutTarget.bookingCode}</h2><p>Phòng {checkOutTarget.roomNumber} · {checkOutTarget.roomName}</p><p>Giá snapshot: {Number(checkOutTarget.totalPrice ?? 0).toLocaleString('vi-VN')} ₫</p><p>Xác nhận trả phòng và tạo nhiệm vụ dọn phòng?</p><div className="operations-detail__actions"><button type="button" className="button button--outline" disabled={checkOutBusy} onClick={() => setCheckOutTarget(null)}>Hủy</button><button type="button" className="button button--primary" disabled={checkOutBusy} onClick={confirmCheckOut}>{checkOutBusy ? 'Đang xử lý…' : 'Xác nhận check-out'}</button></div></section></div>}
    {walkInOpen && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !walkInBusy) setWalkInOpen(false) }}><form ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="walk-in-title" onSubmit={submitWalkIn}><button className="operations-detail__close" type="button" disabled={walkInBusy} onClick={() => setWalkInOpen(false)} aria-label="Đóng đặt phòng">×</button><h2 id="walk-in-title">Đặt phòng tại quầy</h2><label>Phòng<select required value={walkInForm.roomId} onChange={(e) => updateWalkInForm({ roomId: e.target.value })}><option value="">Chọn phòng</option>{walkInRooms.map((room) => <option key={room.id} value={room.id}>{room.roomNumber} · {room.name} (tối đa {room.capacity} khách)</option>)}</select></label><label>Ngày nhận<input required type="date" min={todayISO()} value={walkInForm.checkInDate} onChange={(e) => updateWalkInForm({ checkInDate: e.target.value })} /></label><label>Ngày trả<input required type="date" min={walkInForm.checkInDate} value={walkInForm.checkOutDate} onChange={(e) => updateWalkInForm({ checkOutDate: e.target.value })} /></label><label>Số khách<input required type="number" min="1" max="20" value={walkInForm.guests} onChange={(e) => updateWalkInForm({ guests: e.target.value })} /></label><label>Ghi chú<textarea maxLength="2000" value={walkInForm.notes} onChange={(e) => updateWalkInForm({ notes: e.target.value })} /></label><label className="operations-front-desk__checkbox"><input type="checkbox" checked={walkInForm.checkInNow} onChange={(e) => updateWalkInForm({ checkInNow: e.target.checked })} /> Check-in ngay (chỉ ngày hôm nay)</label><div className="operations-detail__actions"><button type="button" className="button button--outline" disabled={walkInBusy} onClick={() => setWalkInOpen(false)}>Hủy</button><button type="submit" className="button button--primary" disabled={walkInBusy}>{walkInBusy ? 'Đang tạo…' : 'Tạo booking'}</button></div></form></div>}
  </div>
}
