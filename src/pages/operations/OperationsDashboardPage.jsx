import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'

function Section({ title, rows, empty }) {
  return <section className="admin-panel operations-section"><h2>{title}</h2>{rows.length === 0 ? <p>{empty}</p> :
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Mã booking</th><th>Phòng</th><th>Nhận phòng</th><th>Trả phòng</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id ?? row.stayId}><td>{row.bookingCode}</td><td>{row.roomNumber} · {row.roomName}</td><td>{row.checkInDate}</td><td>{row.checkOutDate}</td></tr>)}</tbody></table></div>}</section>
}

function ReceptionView({ data }) {
  return <>
    <div className="admin-page__header"><div><span className="eyebrow">VẬN HÀNH · {data.date}</span><h1>Tổng quan lễ tân</h1><p>Khách đến, khách trả phòng và booking sắp tới.</p></div></div>
    <div className="metric-grid"><article><small>Khách đến hôm nay</small><strong>{data.arrivalCount ?? data.arrivalsToday.length}</strong></article><article><small>Khách trả phòng</small><strong>{data.departureCount ?? data.departuresToday.length}</strong></article><article><small>Booking sắp tới</small><strong>{data.pendingBookingCount ?? data.pendingBookings.length}</strong></article><article><small>Đang lưu trú</small><strong>{data.inHouseCount}</strong></article></div>
    <Section title="Khách sắp đến" rows={data.arrivalsToday} empty="Không có khách đến hôm nay." />
    <Section title="Khách sắp trả phòng" rows={data.departuresToday} empty="Không có khách trả phòng hôm nay." />
    <Section title="Booking cần xử lý" rows={data.pendingBookings} empty="Không có booking sắp tới." />
  </>
}

function HousekeepingView({ tasks, onUpdate, updatingId }) {
  const grouped = useMemo(() => Object.fromEntries(['PENDING', 'IN_PROGRESS', 'COMPLETED'].map((status) => [status, tasks.filter((task) => task.status === status)])), [tasks])
  return <>
    <div className="admin-page__header"><div><span className="eyebrow">VẬN HÀNH · BUỒNG PHÒNG</span><h1>Nhiệm vụ dọn phòng</h1><p>Nhận nhiệm vụ và cập nhật trạng thái phòng.</p></div></div>
    <div className="metric-grid">{Object.entries(grouped).map(([status, list]) => <article key={status}><small>{status}</small><strong>{list.length}</strong></article>)}</div>
    {tasks.length === 0 ? <EmptyState title="Chưa có nhiệm vụ" message="Các nhiệm vụ dọn phòng được giao sẽ xuất hiện tại đây." /> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Phòng</th><th>Nhiệm vụ</th><th>Ưu tiên</th><th>Hạn</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{tasks.map((task) => <tr key={task.id}><td>{task.roomNumber} · {task.roomName}</td><td>{task.taskType}</td><td>{task.priority}</td><td>{task.dueAt ? new Date(task.dueAt).toLocaleString() : '—'}</td><td>{task.status}</td><td>{task.status === 'PENDING' && <button className="button button--small button--navy" disabled={updatingId === task.id} onClick={() => onUpdate(task, 'IN_PROGRESS')}>Bắt đầu dọn</button>}{task.status === 'IN_PROGRESS' && <button className="button button--small button--copper" disabled={updatingId === task.id} onClick={() => onUpdate(task, 'COMPLETED')}>Hoàn tất</button>}</td></tr>)}</tbody></table></div>}
  </>
}

export default function OperationsDashboardPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const location = useLocation()
  const role = String(user?.role ?? '').toUpperCase()
  const housekeepingOnly = role === 'HOUSEKEEPING' || location.pathname.endsWith('/housekeeping')
  const needsReception = !housekeepingOnly && role !== 'HOUSEKEEPING'
  const needsTasks = housekeepingOnly || role === 'MANAGER' || role === 'ADMIN'
  const [reception, setReception] = useState(null)
  const [tasks, setTasks] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatingId, setUpdatingId] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [overview, taskList] = await Promise.all([needsReception ? api.operations.getReceptionOverview() : Promise.resolve(null), needsTasks ? api.operations.getHousekeepingTasks({ mine: role === 'HOUSEKEEPING' }) : Promise.resolve(null)])
      setReception(overview); setTasks(taskList)
    } catch (reason) { setError(getErrorMessage(reason, 'Không thể tải dữ liệu vận hành.')) }
    finally { setLoading(false) }
  }, [needsReception, needsTasks, role])
  useEffect(() => { load() }, [load])
  const update = async (task, status) => {
    setUpdatingId(task.id)
    try { const updated = await api.operations.updateHousekeepingTaskStatus(task.id, { status }); setTasks((current) => current.map((item) => item.id === task.id ? { ...item, ...updated } : item)); showToast(status === 'COMPLETED' ? 'Đã hoàn tất nhiệm vụ.' : 'Đã nhận nhiệm vụ dọn phòng.') }
    catch (reason) { showToast(getErrorMessage(reason, 'Không thể cập nhật nhiệm vụ.'), 'error') }
    finally { setUpdatingId('') }
  }
  if (loading) return <div className="admin-page"><LoadingState label="Đang tải dữ liệu vận hành…" /></div>
  if (error) return <div className="admin-page"><ErrorState message={error} onRetry={load} /></div>
  if (housekeepingOnly) return <div className="admin-page"><HousekeepingView tasks={tasks ?? []} onUpdate={update} updatingId={updatingId} /></div>
  return <div className="admin-page"><ReceptionView data={reception} />{needsTasks && <HousekeepingView tasks={tasks ?? []} onUpdate={update} updatingId={updatingId} />}</div>
}
