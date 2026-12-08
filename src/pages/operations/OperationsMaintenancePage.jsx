import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { ErrorState, LoadingState, EmptyState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { todayISO, addDays } from '../../utils/date'
import { loadRoomBookingWarnings } from './bookingWarnings'

const roles = ['HOUSEKEEPING', 'RECEPTIONIST', 'MANAGER', 'ADMIN']
const managers = ['MANAGER', 'ADMIN']
const priorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT']
const statuses = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED']

export default function OperationsMaintenancePage() {
  const role = String(useAuth().user?.role ?? '').toUpperCase()
  const { showToast } = useToast()
  const [rows, setRows] = useState([]); const [rooms, setRooms] = useState([])
  const [status, setStatus] = useState(''); const [priority, setPriority] = useState('')
  const [loading, setLoading] = useState(true); const [error, setError] = useState('')
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [updatingIds, setUpdatingIds] = useState(() => new Set())
  const [bookingWarnings, setBookingWarnings] = useState([]); const [warningLoading, setWarningLoading] = useState(false); const [warningError, setWarningError] = useState('')
  const [form, setForm] = useState({ roomId: '', title: '', description: '', priority: 'NORMAL', blockStartDate: '', blockEndDate: '' })
  const requestIdRef = useRef(0); const currentFilterRef = useRef(''); const loadRef = useRef(null)
  const warningRequestIdRef = useRef(0)
  currentFilterRef.current = JSON.stringify({ status, priority })
  const dialogRef = useDialogAccessibility({ open, onClose: () => setOpen(false), closeDisabled: busy })
  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current; const filterKey = JSON.stringify({ status, priority })
    setLoading(true); setError('')
    try {
      const result = await api.operations.getMaintenanceRequests({ ...(status ? { status } : {}), ...(priority ? { priority } : {}) })
      if (requestId !== requestIdRef.current || filterKey !== currentFilterRef.current) return
      setRows(result)
    } catch (reason) {
      if (requestId === requestIdRef.current && filterKey === currentFilterRef.current) setError(getErrorMessage(reason, 'Không thể tải yêu cầu bảo trì.'))
    } finally {
      if (requestId === requestIdRef.current && filterKey === currentFilterRef.current) setLoading(false)
    }
  }, [status, priority])
  loadRef.current = load
  useEffect(() => { load(); return () => { requestIdRef.current += 1 } }, [load])
  const warningStartDate = form.blockStartDate || todayISO()
  const warningEndDate = form.blockEndDate && form.blockEndDate > warningStartDate ? form.blockEndDate : addDays(warningStartDate, 1)
  useEffect(() => {
    const requestId = ++warningRequestIdRef.current
    if (!open || !form.roomId || !warningStartDate || !warningEndDate) {
      setBookingWarnings([]); setWarningError(''); setWarningLoading(false)
      return () => { warningRequestIdRef.current += 1 }
    }
    setBookingWarnings([]); setWarningError(''); setWarningLoading(true)
    loadRoomBookingWarnings(api, form.roomId, warningStartDate, warningEndDate)
      .then((warnings) => { if (requestId === warningRequestIdRef.current) setBookingWarnings(warnings) })
      .catch(() => { if (requestId === warningRequestIdRef.current) setWarningError('Không thể kiểm tra lịch phòng lúc này.') })
      .finally(() => { if (requestId === warningRequestIdRef.current) setWarningLoading(false) })
    return () => { if (requestId === warningRequestIdRef.current) warningRequestIdRef.current += 1 }
  }, [open, form.roomId, warningStartDate, warningEndDate])
  const openForm = async () => {
    setOpen(true)
    try { const result = await api.operations.getOperationRooms(); setRooms((result.rooms ?? []).filter((room) => room.status === 'ACTIVE')) }
    catch (reason) { showToast(getErrorMessage(reason), 'error') }
  }
  const create = async (event) => {
    event.preventDefault(); setBusy(true)
    try {
      const created = await api.operations.createMaintenanceRequest({ ...form, description: form.description,
        ...(managers.includes(role) && form.blockStartDate ? { blockStartDate: form.blockStartDate } : {}),
        ...(managers.includes(role) && form.blockEndDate ? { blockEndDate: form.blockEndDate } : {}) })
      setOpen(false); setForm({ roomId: '', title: '', description: '', priority: 'NORMAL', blockStartDate: '', blockEndDate: '' })
      const warnings = created.warnings ?? []
      if (warnings.length) showToast(`L\u01b0u \u00fd: ${warnings.map((item) => `${item.warningType === 'ARRIVING' ? 's\u1ebd nh\u1eadn ph\u00f2ng' : '\u0111ang l\u01b0u tr\u00fa'} (${item.bookingCode})`).join(', ')} trong th\u1eddi gian b\u1ea3o tr\u00ec.`, 'info')
      else showToast('\u0110\u00e3 t\u1ea1o y\u00eau c\u1ea7u b\u1ea3o tr\u00ec.')
      await loadRef.current?.()
    } catch (reason) { showToast(getErrorMessage(reason, 'Không thể tạo yêu cầu bảo trì.'), 'error') }
    finally { setBusy(false) }
  }
  const updateStatus = async (row, nextStatus) => {
    setUpdatingIds((current) => new Set(current).add(row.id))
    try { await api.operations.updateMaintenanceRequestStatus(row.id, { status: nextStatus }); showToast('Đã cập nhật trạng thái bảo trì.'); await loadRef.current?.() }
    catch (reason) { showToast(getErrorMessage(reason), 'error') }
    finally { setUpdatingIds((current) => { const next = new Set(current); next.delete(row.id); return next }) }
  }
  if (!roles.includes(role)) return <Navigate to="/forbidden" replace />
  return <div className="admin-page operations-maintenance">
    <div className="admin-page__header"><div><span className="eyebrow">HOTEL OPERATIONS</span><h1>Bảo trì phòng</h1><p>Ghi nhận sự cố và đồng bộ thời gian khóa phòng với lịch đặt.</p></div>{managers.includes(role) && <button className="button button--primary" type="button" onClick={openForm}>Báo bảo trì</button>}</div>
    <section className="operations-front-desk__filters"><label>Trạng thái<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Tất cả</option>{statuses.map((value) => <option key={value}>{value}</option>)}</select></label><label>Ưu tiên<select value={priority} onChange={(e) => setPriority(e.target.value)}><option value="">Tất cả</option>{priorities.map((value) => <option key={value}>{value}</option>)}</select></label></section>
    {error && <ErrorState message={error} onRetry={load} />}{loading && <LoadingState label="Đang tải yêu cầu bảo trì…" />}
    {!loading && !error && rows.length === 0 && <EmptyState title="Chưa có yêu cầu bảo trì" message="Các sự cố phòng sẽ xuất hiện tại đây." />}
    {!loading && !error && rows.length > 0 && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Phòng</th><th>Sự cố</th><th>Ưu tiên</th><th>Trạng thái</th><th>Khóa lịch</th><th>Thao tác</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.roomNumber} · {row.roomName}</td><td><strong>{row.title}</strong><small>{row.description}</small></td><td>{row.priority}</td><td>{row.status}</td><td>{row.blockStartDate ? `${row.blockStartDate} → ${row.blockEndDate ?? 'không thời hạn'}` : 'Không khóa'}</td><td className="operations-front-desk__actions">{managers.includes(role) && row.status === 'OPEN' && <button disabled={updatingIds.has(row.id)} className="button button--small button--primary" onClick={() => updateStatus(row, 'IN_PROGRESS')}>Bắt đầu</button>}{managers.includes(role) && ['OPEN', 'IN_PROGRESS'].includes(row.status) && <><button disabled={updatingIds.has(row.id)} className="button button--small button--outline" onClick={() => updateStatus(row, 'RESOLVED')}>Hoàn tất</button><button disabled={updatingIds.has(row.id)} className="button button--small button--outline" onClick={() => updateStatus(row, 'CANCELLED')}>Hủy</button></>}</td></tr>)}</tbody></table></div>}
    {open && <div className="operations-detail-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setOpen(false) }}><form ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="maintenance-title" onSubmit={create}><button className="operations-detail__close" type="button" onClick={() => setOpen(false)} aria-label="Đóng">×</button><h2 id="maintenance-title">Báo bảo trì phòng</h2><label>Phòng<select required value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}><option value="">Chọn phòng</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.roomNumber} · {room.name}</option>)}</select></label><label>Tiêu đề<input required minLength={2} maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label><label>Mô tả<textarea maxLength={4000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><label>Ưu tiên<select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{priorities.map((value) => <option key={value}>{value}</option>)}</select></label>{managers.includes(role) && <><label>Khóa từ ngày<input type="date" min={todayISO()} value={form.blockStartDate} onChange={(e) => setForm({ ...form, blockStartDate: e.target.value })} /></label><label>Đến ngày (không bao gồm)<input type="date" min={form.blockStartDate ? addDays(form.blockStartDate, 1) : todayISO()} value={form.blockEndDate} onChange={(e) => setForm({ ...form, blockEndDate: e.target.value })} /></label></>}{warningLoading && <p className="inline-notice" role="status">{'\u0110ang ki\u1ec3m tra l\u1ecbch ph\u00f2ng...'}</p>}{warningError && <p className="inline-notice inline-notice--warning" role="alert">{warningError}</p>}{bookingWarnings.length > 0 && <div className="inline-notice inline-notice--warning" role="alert"><strong>{'\u26a0 L\u01b0u ý: ph\u00f2ng c\u00f3 booking trong kho\u1ea3ng th\u1eddi gian n\u00e0y.'}</strong><ul>{bookingWarnings.map((item) => <li key={item.bookingId}>{item.warningType === 'ARRIVING' ? 'D\u1ef1 ki\u1ebfn nh\u1eadn ph\u00f2ng' : '\u0110ang c\u00f3 kh\u00e1ch l\u01b0u tr\u00fa'} - {item.bookingCode} ({item.checkInDate} - {item.checkOutDate})</li>)}</ul></div>}<div className="operations-detail__actions"><button type="button" className="button button--outline" disabled={busy} onClick={() => setOpen(false)}>Hủy</button><button type="submit" className="button button--primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Tạo yêu cầu'}</button></div></form></div>}
  </div>
}
