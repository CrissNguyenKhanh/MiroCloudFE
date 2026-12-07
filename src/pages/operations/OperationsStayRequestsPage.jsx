import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'

const roles = ['RECEPTIONIST', 'HOUSEKEEPING', 'MANAGER', 'ADMIN']
const statuses = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']
const categories = ['AMENITIES', 'CLEANING', 'MAINTENANCE', 'LATE_CHECKOUT', 'OTHER']

export default function OperationsStayRequestsPage() {
  const role = String(useAuth().user?.role ?? '').toUpperCase()
  const { showToast } = useToast()
  const [rows, setRows] = useState([]); const [status, setStatus] = useState(''); const [category, setCategory] = useState('')
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [selected, setSelected] = useState(null); const [updatingIds, setUpdatingIds] = useState(() => new Set())
  const requestIdRef = useRef(0); const currentFilterRef = useRef(''); const loadRef = useRef(null)
  currentFilterRef.current = JSON.stringify({ status, category })
  const dialogRef = useDialogAccessibility({ open: Boolean(selected), onClose: () => setSelected(null) })
  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current; const filterKey = JSON.stringify({ status, category })
    setLoading(true); setError('')
    try {
      const result = await api.operations.getStayRequests({ ...(status ? { status } : {}), ...(category ? { category } : {}) })
      if (requestId !== requestIdRef.current || filterKey !== currentFilterRef.current) return
      setRows(result)
    } catch (reason) {
      if (requestId === requestIdRef.current && filterKey === currentFilterRef.current) setError(getErrorMessage(reason, 'Không thể tải yêu cầu lưu trú.'))
    } finally {
      if (requestId === requestIdRef.current && filterKey === currentFilterRef.current) setLoading(false)
    }
  }, [status, category])
  loadRef.current = load
  useEffect(() => { load(); return () => { requestIdRef.current += 1 } }, [load])
  const updateStatus = async (row, next) => {
    setUpdatingIds((current) => new Set(current).add(row.id))
    try { await api.operations.updateStayRequestStatus(row.id, { status: next }); showToast('\u0110\u00e3 c\u1eadp nh\u1eadt y\u00eau c\u1ea7u l\u01b0u tr\u00fa.'); await loadRef.current?.() }
    catch (reason) { showToast(getErrorMessage(reason), 'error') }
    finally { setUpdatingIds((current) => { const updated = new Set(current); updated.delete(row.id); return updated }) }
  }
  if (!roles.includes(role)) return <Navigate to="/forbidden" replace />
  return <div className="admin-page operations-stay-requests"><div className="admin-page__header"><div><span className="eyebrow">HOTEL OPERATIONS</span><h1>Yêu cầu lưu trú</h1><p>Tiếp nhận và xử lý yêu cầu phát sinh từ khách đang lưu trú (gửi từ mục Đặt phòng của tôi, ví dụ: thêm khăn, dọn phòng, check-out muộn).</p></div></div>
    <section className="operations-front-desk__filters"><label>Trạng thái<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Tất cả</option>{statuses.map((value) => <option key={value}>{value}</option>)}</select></label><label>Danh mục<select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Tất cả</option>{categories.map((value) => <option key={value}>{value}</option>)}</select></label></section>
    {error && <ErrorState message={error} onRetry={load} />}{loading && <LoadingState label="Đang tải yêu cầu lưu trú…" />}{!loading && !error && !rows.length && <EmptyState title="Chưa có yêu cầu" message="Yêu cầu của khách sẽ hiển thị tại đây." />}
    {!loading && !error && rows.length > 0 && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Phòng</th><th>Booking</th><th>Danh mục</th><th>Yêu cầu</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.roomNumber} · {row.roomName}</td><td>{row.bookingCode}</td><td>{row.category}</td><td><button className="text-link" type="button" onClick={() => setSelected(row)}>{row.title}</button></td><td>{row.status}</td><td className="operations-front-desk__actions">{row.status === 'PENDING' && <button className="button button--small button--primary" disabled={updatingIds.has(row.id)} onClick={() => updateStatus(row, 'IN_PROGRESS')}>Tiếp nhận</button>}{row.status === 'IN_PROGRESS' && <button className="button button--small button--primary" disabled={updatingIds.has(row.id)} onClick={() => updateStatus(row, 'COMPLETED')}>Hoàn tất</button>}{['PENDING', 'IN_PROGRESS'].includes(row.status) && <button className="button button--small button--outline" disabled={updatingIds.has(row.id)} onClick={() => updateStatus(row, 'CANCELLED')}>Hủy</button>}</td></tr>)}</tbody></table></div>}
    {selected && <div className="operations-detail-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="request-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label="Đóng">×</button><h2 id="request-detail-title">{selected.title}</h2><p>{selected.bookingCode} · {selected.roomNumber} · {selected.category}</p><p>{selected.notes || 'Không có ghi chú.'}</p><p>Trạng thái: {selected.status}</p></section></div>}
  </div>
}
