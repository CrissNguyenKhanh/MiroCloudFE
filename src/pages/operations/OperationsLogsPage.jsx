import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'

const roles = ['MANAGER', 'ADMIN']
const PAGE_SIZE = 20
const roleLabels = { RECEPTIONIST: 'Lễ tân', HOUSEKEEPING: 'Buồng phòng', MANAGER: 'Quản lý', ADMIN: 'Quản trị viên', CUSTOMER: 'Khách hàng', USER: 'Khách hàng' }
const actionLabels = {
  STAY_CHECKED_IN: 'Check-in khách',
  STAY_CHECKED_OUT: 'Check-out khách',
  STAY_ROOM_TRANSFERRED: 'Chuyển phòng',
  WALK_IN_BOOKING_CREATED: 'Đặt phòng tại quầy',
  ROOM_OPERATION_STATUS_UPDATED: 'Cập nhật trạng thái phòng',
  HOUSEKEEPING_TASK_CREATED: 'Tạo nhiệm vụ dọn phòng',
  HOUSEKEEPING_TASK_ASSIGNED: 'Phân công dọn phòng',
  HOUSEKEEPING_TASK_STATUS_UPDATED: 'Cập nhật nhiệm vụ dọn',
  MAINTENANCE_CREATED: 'Tạo yêu cầu bảo trì',
  MAINTENANCE_STATUS_UPDATED: 'Cập nhật bảo trì',
  MAINTENANCE_REQUEST_CREATED: 'Tạo yêu cầu bảo trì',
  MAINTENANCE_REQUEST_STATUS_UPDATED: 'Cập nhật bảo trì',
  STAY_REQUEST_CREATED: 'Khách gửi yêu cầu lưu trú',
  STAY_REQUEST_STATUS_UPDATED: 'Xử lý yêu cầu lưu trú',
}
const entityLabels = {
  STAY: 'Lưu trú',
  ROOM: 'Phòng',
  BOOKING: 'Đặt phòng',
  HOUSEKEEPING_TASK: 'Nhiệm vụ dọn',
  MAINTENANCE_REQUEST: 'Bảo trì',
  STAY_REQUEST: 'Yêu cầu lưu trú',
}

export default function OperationsLogsPage() {
  const { user: currentUser } = useAuth()
  const role = String(currentUser?.role ?? '').toUpperCase()
  const canListUsers = role === 'ADMIN'
  const [filters, setFilters] = useState({ action: '', entityType: '', startDate: '', endDate: ''})
  const [page, setPage] = useState(1); const [rows, setRows] = useState([]); const [meta, setMeta] = useState(null)
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [selected, setSelected] = useState(null)
  const requestIdRef = useRef(0); const currentViewRef = useRef(''); const loadRef = useRef(null)
  currentViewRef.current = JSON.stringify({ filters, page })
  const dialogRef = useDialogAccessibility({ open: Boolean(selected), onClose: () => setSelected(null) })
  const load = useCallback(async () => { const requestId = ++requestIdRef.current; const viewKey = JSON.stringify({ filters, page }); setLoading(true); setError(''); try {
    const [result, usersResult] = await Promise.all([
      api.operations.getOperationLogs({ ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), page, limit: PAGE_SIZE }),
      canListUsers ? api.identity?.adminListUsers?.().catch(() => null) : null,
    ])
    if (requestId !== requestIdRef.current || viewKey !== currentViewRef.current) return
    setRows(result.data ?? []); setMeta(result.meta ?? null)
    if (usersResult?.data) setUsers(usersResult.data)
  } catch (reason) { if (requestId === requestIdRef.current && viewKey === currentViewRef.current) setError(getErrorMessage(reason, 'Không thể tải nhật ký vận hành.')) } finally { if (requestId === requestIdRef.current && viewKey === currentViewRef.current) setLoading(false) } }, [canListUsers, filters, page])
  loadRef.current = load
  useEffect(() => { load(); return () => { requestIdRef.current += 1 } }, [load])
  const userMap = useMemo(() => {
    const map = new Map()
    for (const u of users) map.set(u.id, u.fullName || u.email)
    if (currentUser?.id && !map.has(currentUser.id)) map.set(currentUser.id, currentUser.fullName || currentUser.email)
    return map
  }, [currentUser, users])
  const formatActor = (row) => userMap.get(row.actorId) || `${roleLabels[row.actorRole] ?? row.actorRole} #${String(row.actorId).slice(0, 8)}`
  const formatTarget = (row) => {
    const entity = entityLabels[row.entityType] ?? row.entityType
    if (row.roomNumber) return `${entity} · Phòng ${row.roomNumber}`
    return `${entity} #${String(row.entityId).slice(0, 8)}`
  }
  const updateFilter = (key, value) => { setPage(1); setFilters((current) => ({ ...current, [key]: value })) }
  if (!roles.includes(role)) return <Navigate to="/forbidden" replace />
  const totalPages = Math.max(1, Math.ceil((meta?.total ?? 0) / PAGE_SIZE))
  return <div className="admin-page operations-logs"><div className="admin-page__header"><div><span className="eyebrow">HOTEL OPERATIONS</span><h1>Lịch sử vận hành</h1><p>Nhật ký thao tác đã loại bỏ thông tin cá nhân nhạy cảm.</p></div></div>
    <section className="operations-front-desk__filters"><label>Hành động<input value={filters.action} onChange={(e) => updateFilter('action', e.target.value)} placeholder="Ví dụ: STAY_CHECKED_IN" /></label><label>Loại đối tượng<input value={filters.entityType} onChange={(e) => updateFilter('entityType', e.target.value)} placeholder="ROOM, STAY…" /></label><label>Từ ngày<input type="date" value={filters.startDate} onChange={(e) => updateFilter('startDate', e.target.value)} /></label><label>Đến ngày<input type="date" value={filters.endDate} min={filters.startDate || undefined} onChange={(e) => updateFilter('endDate', e.target.value)} /></label></section>
    {error && <ErrorState message={error} onRetry={load} />}{loading && <LoadingState label="Đang tải lịch sử vận hành…" />}{!loading && !error && !rows.length && <EmptyState title="Chưa có lịch sử" message="Các thao tác vận hành sẽ xuất hiện tại đây." />}
    {!loading && !error && rows.length > 0 && <><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Vai trò</th><th>Hành động</th><th>Đối tượng</th><th>Tóm tắt</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{new Date(row.createdAt).toLocaleString('vi-VN')}</td><td>{formatActor(row)}</td><td>{roleLabels[row.actorRole] ?? row.actorRole}</td><td>{actionLabels[row.action] ?? row.action}</td><td>{formatTarget(row)}</td><td><button className="text-link" type="button" onClick={() => setSelected(row)}>{row.summary}</button></td></tr>)}</tbody></table></div><nav className="pagination" aria-label="Phân trang lịch sử"><button className="button button--outline" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Trang trước</button><span>Trang {page} / {totalPages}</span><button className="button button--outline" type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Trang sau</button></nav></>}
    {selected && <div className="operations-detail-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="log-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label="Đóng">×</button><h2 id="log-detail-title">{actionLabels[selected.action] ?? selected.action}</h2><p>{selected.summary}</p><dl><dt>Người thực hiện</dt><dd>{formatActor(selected)} · {roleLabels[selected.actorRole] ?? selected.actorRole}</dd><dt>Đối tượng</dt><dd>{formatTarget(selected)} (ID: {selected.entityId})</dd><dt>Phòng</dt><dd>{selected.roomNumber ? `Phòng ${selected.roomNumber} · ${selected.roomName ?? ''}` : '—'}</dd><dt>Thời gian</dt><dd>{new Date(selected.createdAt).toLocaleString('vi-VN')}</dd></dl><pre>{JSON.stringify(selected.metadata, null, 2)}</pre></section></div>}
  </div>
}
