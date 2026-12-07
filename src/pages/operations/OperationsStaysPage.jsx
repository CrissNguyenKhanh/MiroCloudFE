import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { formatDateVN } from '../../utils/date'

const receptionRoles = ['RECEPTIONIST', 'MANAGER', 'ADMIN']

export default function OperationsStaysPage() {
  const { user } = useAuth()
  const role = String(user?.role ?? '').toUpperCase()
  const { showToast } = useToast()
  const [status, setStatus] = useState('CHECKED_IN')
  const [floor, setFloor] = useState('')
  const [search, setSearch] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [checkoutTarget, setCheckoutTarget] = useState(null)
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const dialogRef = useDialogAccessibility({ open: Boolean(selected || checkoutTarget),
    onClose: () => { setSelected(null); setCheckoutTarget(null) }, closeDisabled: checkoutBusy })
  const requestIdRef = useRef(0)
  const currentFiltersRef = useRef(null)
  const currentFiltersKeyRef = useRef('')
  const currentFilters = { status, floor, search }
  const currentFiltersKey = JSON.stringify(currentFilters)
  currentFiltersRef.current = currentFilters
  currentFiltersKeyRef.current = currentFiltersKey

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const queryKey = currentFiltersKeyRef.current
    const filters = currentFiltersRef.current
    setLoading(true); setError('')
    try {
      const params = { status: filters.status }
      if (filters.floor) params.floor = filters.floor
      if (filters.search.trim()) params.search = filters.search.trim()
      const result = await api.operations.getOperationsStays(params)
      if (requestId !== requestIdRef.current || queryKey !== currentFiltersKeyRef.current) return
      setRows(result)
    } catch (reason) {
      if (requestId === requestIdRef.current && queryKey === currentFiltersKeyRef.current) {
        setError(getErrorMessage(reason, 'Không thể tải danh sách khách lưu trú.'))
      }
    } finally {
      if (requestId === requestIdRef.current && queryKey === currentFiltersKeyRef.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    load()
    return () => { requestIdRef.current += 1 }
  }, [floor, load, search, status])

  const checkOut = async (stay) => {
    setCheckoutBusy(true)
    try {
      const result = await api.operations.checkOutStay(stay.stayId, {})
      showToast(`Đã check-out và tạo nhiệm vụ dọn phòng ${result.housekeepingTask?.id ?? ''}.`)
      setSelected(null); setCheckoutTarget(null)
      await load()
    } catch (reason) { showToast(getErrorMessage(reason, 'Không thể check-out kỳ lưu trú.'), 'error') }
    finally { setCheckoutBusy(false) }
  }

  if (!receptionRoles.includes(role)) return <Navigate to="/forbidden" replace />

  return <div className="admin-page operations-stays">
    <div className="admin-page__header"><div><span className="eyebrow">VẬN HÀNH · LỄ TÂN</span><h1>Khách đang lưu trú</h1><p>Tra cứu khách đã nhận phòng và các kỳ lưu trú đã kết thúc.</p></div></div>
    <section className="operations-front-desk__filters" aria-label="Bộ lọc kỳ lưu trú">
      <label>Trạng thái<select aria-label="Lọc trạng thái lưu trú" value={status} onChange={(event) => setStatus(event.target.value)}><option value="CHECKED_IN">Đang lưu trú</option><option value="CHECKED_OUT">Đã check-out</option><option value="ALL">Tất cả</option></select></label>
      <label>Tầng<input aria-label="Lọc theo tầng lưu trú" type="number" value={floor} onChange={(event) => setFloor(event.target.value)} placeholder="Tất cả" /></label>
      <label>Tìm booking hoặc phòng<input aria-label="Tìm booking hoặc phòng lưu trú" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Mã booking hoặc số phòng" /></label>
    </section>
    {error && <ErrorState message={error} onRetry={load} />}
    {loading && <LoadingState label="Đang tải danh sách lưu trú…" />}
    {!loading && !error && rows.length === 0 && <EmptyState title="Không có kỳ lưu trú" message="Thử thay đổi trạng thái hoặc bộ lọc." />}
    {!loading && !error && rows.length > 0 && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Booking</th><th>Phòng</th><th>Tầng</th><th>Nhận phòng</th><th>Trả phòng</th><th>Khách</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
      {rows.map((stay) => <tr key={stay.stayId}><td><strong>{stay.bookingCode}</strong></td><td>{stay.roomNumber} · {stay.roomName}</td><td>{stay.floor ?? '—'}</td><td>{formatDateVN(stay.checkInDate)}</td><td>{formatDateVN(stay.checkOutDate)}</td><td>{stay.guests}</td><td>{stay.status === 'CHECKED_IN' ? 'Đang lưu trú' : 'Đã check-out'}</td><td className="operations-front-desk__actions"><button className="button button--small button--outline" type="button" onClick={() => setSelected(stay)}>Chi tiết</button>{stay.status === 'CHECKED_IN' && <button className="button button--small button--primary" type="button" onClick={() => setCheckoutTarget(stay)}>Check-out</button>}</td></tr>)}
    </tbody></table></div>}
    {selected && <div className="operations-detail-backdrop"><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="stay-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label="Đóng chi tiết kỳ lưu trú">×</button><span className="eyebrow">CHI TIẾT KỲ LƯU TRÚ</span><h2 id="stay-detail-title">{selected.bookingCode}</h2><dl><dt>Phòng</dt><dd>{selected.roomNumber} · {selected.roomName} · tầng {selected.floor ?? '—'}</dd><dt>Trạng thái</dt><dd>{selected.status}</dd><dt>Ngày nhận</dt><dd>{formatDateVN(selected.checkInDate)}</dd><dt>Ngày trả</dt><dd>{formatDateVN(selected.checkOutDate)}</dd><dt>Số khách</dt><dd>{selected.guests}</dd><dt>Đã nhận lúc</dt><dd>{selected.checkedInAt ? new Date(selected.checkedInAt).toLocaleString('vi-VN') : '—'}</dd><dt>Đã trả lúc</dt><dd>{selected.checkedOutAt ? new Date(selected.checkedOutAt).toLocaleString('vi-VN') : '—'}</dd></dl>{selected.status === 'CHECKED_IN' && <button className="button button--primary" type="button" onClick={() => { setCheckoutTarget(selected); setSelected(null) }}>Check-out</button>}</section></div>}
    {checkoutTarget && <div className="operations-detail-backdrop"><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="stay-checkout-title"><button className="operations-detail__close" type="button" disabled={checkoutBusy} onClick={() => setCheckoutTarget(null)} aria-label="Đóng xác nhận check-out">×</button><span className="eyebrow">KẾT THÚC KỲ LƯU TRÚ</span><h2 id="stay-checkout-title">Check-out {checkoutTarget.bookingCode}</h2><p>Phòng {checkoutTarget.roomNumber} · {checkoutTarget.roomName}</p><p>Giá snapshot: {Number(checkoutTarget.totalPrice ?? 0).toLocaleString('vi-VN')} ₫</p><p>Xác nhận check-out và tạo nhiệm vụ dọn phòng?</p><div className="operations-detail__actions"><button className="button button--outline" type="button" disabled={checkoutBusy} onClick={() => setCheckoutTarget(null)}>Hủy</button><button className="button button--primary" type="button" disabled={checkoutBusy} onClick={() => checkOut(checkoutTarget)}>{checkoutBusy ? 'Đang xử lý…' : 'Xác nhận check-out'}</button></div></section></div>}
  </div>
}
