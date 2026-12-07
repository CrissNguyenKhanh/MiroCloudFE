import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'

const roles = ['MANAGER', 'ADMIN']
const PAGE_SIZE = 20

export default function OperationsLogsPage() {
  const role = String(useAuth().user?.role ?? '').toUpperCase()
  const [filters, setFilters] = useState({ action: '', entityType: '', startDate: '', endDate: ''})
  const [page, setPage] = useState(1); const [rows, setRows] = useState([]); const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [selected, setSelected] = useState(null)
  const requestIdRef = useRef(0); const currentViewRef = useRef(''); const loadRef = useRef(null)
  currentViewRef.current = JSON.stringify({ filters, page })
  const dialogRef = useDialogAccessibility({ open: Boolean(selected), onClose: () => setSelected(null) })
  const load = useCallback(async () => { const requestId = ++requestIdRef.current; const viewKey = JSON.stringify({ filters, page }); setLoading(true); setError(''); try {
    const result = await api.operations.getOperationLogs({ ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), page, limit: PAGE_SIZE })
    if (requestId !== requestIdRef.current || viewKey !== currentViewRef.current) return
    setRows(result.data ?? []); setMeta(result.meta ?? null)
  } catch (reason) { if (requestId === requestIdRef.current && viewKey === currentViewRef.current) setError(getErrorMessage(reason, 'Không thể tải nhật ký vận hành.')) } finally { if (requestId === requestIdRef.current && viewKey === currentViewRef.current) setLoading(false) } }, [filters, page])
  loadRef.current = load
  useEffect(() => { load(); return () => { requestIdRef.current += 1 } }, [load])
  const updateFilter = (key, value) => { setPage(1); setFilters((current) => ({ ...current, [key]: value })) }
  if (!roles.includes(role)) return <Navigate to="/forbidden" replace />
  const totalPages = Math.max(1, Math.ceil((meta?.total ?? 0) / PAGE_SIZE))
  return <div className="admin-page operations-logs"><div className="admin-page__header"><div><span className="eyebrow">HOTEL OPERATIONS</span><h1>Lịch sử vận hành</h1><p>Nhật ký thao tác đã loại bỏ thông tin cá nhân nhạy cảm.</p></div></div>
    <section className="operations-front-desk__filters"><label>Hành động<input value={filters.action} onChange={(e) => updateFilter('action', e.target.value)} placeholder="Ví dụ: STAY_CHECKED_IN" /></label><label>Loại đối tượng<input value={filters.entityType} onChange={(e) => updateFilter('entityType', e.target.value)} placeholder="ROOM, STAY…" /></label><label>Từ ngày<input type="date" value={filters.startDate} onChange={(e) => updateFilter('startDate', e.target.value)} /></label><label>Đến ngày<input type="date" value={filters.endDate} min={filters.startDate || undefined} onChange={(e) => updateFilter('endDate', e.target.value)} /></label></section>
    {error && <ErrorState message={error} onRetry={load} />}{loading && <LoadingState label="Đang tải lịch sử vận hành…" />}{!loading && !error && !rows.length && <EmptyState title="Chưa có lịch sử" message="Các thao tác vận hành sẽ xuất hiện tại đây." />}
    {!loading && !error && rows.length > 0 && <><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Vai trò</th><th>Hành động</th><th>Đối tượng</th><th>Tóm tắt</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{new Date(row.createdAt).toLocaleString('vi-VN')}</td><td>{row.actorId}</td><td>{row.actorRole}</td><td>{row.action}</td><td>{row.entityType} · {row.entityId}</td><td><button className="text-link" type="button" onClick={() => setSelected(row)}>{row.summary}</button></td></tr>)}</tbody></table></div><nav className="pagination" aria-label="Phân trang lịch sử"><button className="button button--outline" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Trang trước</button><span>Trang {page} / {totalPages}</span><button className="button button--outline" type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Trang sau</button></nav></>}
    {selected && <div className="operations-detail-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="log-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label="Đóng">×</button><h2 id="log-detail-title">{selected.action}</h2><p>{selected.summary}</p><dl><dt>Actor</dt><dd>{selected.actorId} · {selected.actorRole}</dd><dt>Đối tượng</dt><dd>{selected.entityType} · {selected.entityId}</dd><dt>Phòng</dt><dd>{selected.roomId ?? '—'}</dd><dt>Thời gian</dt><dd>{new Date(selected.createdAt).toLocaleString('vi-VN')}</dd></dl><pre>{JSON.stringify(selected.metadata, null, 2)}</pre></section></div>}
  </div>
}
