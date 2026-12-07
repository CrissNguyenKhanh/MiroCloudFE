import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { addDays, todayISO } from '../../utils/date'

const roles = ['RECEPTIONIST', 'MANAGER', 'ADMIN']

export default function OperationsAnalyticsPage() {
  const role = String(useAuth().user?.role ?? '').toUpperCase()
  const [startDate, setStartDate] = useState(addDays(todayISO(), -29)); const [endDate, setEndDate] = useState(addDays(todayISO(), 1))
  const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [selected, setSelected] = useState(null)
  const requestIdRef = useRef(0); const currentIntervalRef = useRef('')
  currentIntervalRef.current = JSON.stringify({ startDate, endDate })
  const dialogRef = useDialogAccessibility({ open: Boolean(selected), onClose: () => setSelected(null) })
  const load = useCallback(async () => { const requestId = ++requestIdRef.current; const intervalKey = JSON.stringify({ startDate, endDate }); setLoading(true); setError(''); try { const result = await api.operations.getRoomUsageAnalytics({ startDate, endDate }); if (requestId !== requestIdRef.current || intervalKey !== currentIntervalRef.current) return; setData(result) }
    catch (reason) { if (requestId === requestIdRef.current && intervalKey === currentIntervalRef.current) setError(getErrorMessage(reason, 'Không thể tải thống kê sử dụng phòng.')) } finally { if (requestId === requestIdRef.current && intervalKey === currentIntervalRef.current) setLoading(false) } }, [startDate, endDate])
  useEffect(() => { load(); return () => { requestIdRef.current += 1 } }, [load])
  if (!roles.includes(role)) return <Navigate to="/forbidden" replace />
  return <div className="admin-page operations-analytics"><div className="admin-page__header"><div><span className="eyebrow">HOTEL OPERATIONS</span><h1>Thống kê sử dụng phòng</h1><p>Số liệu đặt phòng thực tế trong khoảng thời gian đã chọn.</p></div></div>
    <section className="operations-front-desk__filters"><label>Từ ngày<input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label><label>Đến ngày (không bao gồm)<input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} /></label></section>
    {error && <ErrorState message={error} onRetry={load} />}{loading && <LoadingState label="Đang tính thống kê…" />}
    {!loading && !error && data && data.activeRooms === 0 && <EmptyState title="Chưa có phòng hoạt động" message="Thống kê sẽ xuất hiện khi có dữ liệu phòng." />}
    {!loading && !error && data && data.activeRooms > 0 && <><div className="metric-grid"><article><small>Tổng phòng hoạt động</small><strong>{data.activeRooms}</strong></article><article><small>Đang có khách</small><strong>{data.occupiedRooms}</strong></article><article><small>Phòng trống</small><strong>{data.vacantRooms}</strong></article><article><small>Đang bảo trì</small><strong>{data.maintenanceRooms}</strong></article><article><small>Đêm đã đặt</small><strong>{data.totalUsedNights}</strong></article><article><small>Tỷ lệ lấp đầy</small><strong>{Number(data.occupancyRate).toFixed(2)}%</strong></article></div>
      {[['Theo tầng', data.byFloor ?? [], 'floor'], ['Theo hạng phòng', data.byRoomType ?? [], 'roomType']].map(([title, rows, key]) => <section className="admin-panel operations-section" key={title}><h2>{title}</h2><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{key === 'floor' ? 'Tầng' : 'Hạng phòng'}</th><th>Phòng hoạt động</th><th>Đêm đã đặt</th></tr></thead><tbody>{rows.map((row) => <tr key={row[key] ?? 'unassigned'}><td><button className="text-link" type="button" onClick={() => setSelected({ title, row, key })}>{row[key] ?? 'Chưa phân tầng'}</button></td><td>{row.activeRooms}</td><td>{row.usedNights}</td></tr>)}</tbody></table></div></section>)}</>}
    {selected && <div className="operations-detail-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="analytics-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label="Đóng">×</button><h2 id="analytics-detail-title">{selected.title}: {selected.row[selected.key] ?? 'Chưa phân tầng'}</h2><p>Phòng hoạt động: {selected.row.activeRooms}</p><p>Đêm đã đặt trong kỳ: {selected.row.usedNights}</p></section></div>}
  </div>
}
