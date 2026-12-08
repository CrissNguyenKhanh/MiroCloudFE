import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'

const HousekeepingManagerView = lazy(() => import('./OperationsHousekeepingManagerPage'))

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

const taskTypes = ['CHECKOUT_CLEAN', 'STAY_OVER', 'DEEP_CLEAN', 'INSPECTION']
const taskPriorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT']
const taskStatuses = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

function HousekeepingView({ tasks, onUpdate, updatingId, filters, onFilterChange, role, currentUserId }) {
  const grouped = useMemo(() => Object.fromEntries(['PENDING', 'IN_PROGRESS', 'COMPLETED'].map((status) => [status, tasks.filter((task) => task.status === status)])), [tasks])
  const formatAssignee = (assignedTo) => {
    if (!assignedTo) return 'Chưa phân công'
    if (currentUserId && assignedTo === currentUserId) return 'Tôi'
    return `Nhân viên #${String(assignedTo).slice(0, 8)}`
  }
  return <>
    <div className="admin-page__header"><div><span className="eyebrow">VẬN HÀNH · BUỒNG PHÒNG</span><h1>Nhiệm vụ dọn phòng</h1><p>Nhận nhiệm vụ và cập nhật trạng thái phòng.</p></div></div>
    <div className="metric-grid">{Object.entries(grouped).map(([status, list]) => <article key={status}><small>{status}</small><strong>{list.length}</strong></article>)}</div>
    <section className="operations-front-desk__filters operations-housekeeping__filters" aria-label="Bộ lọc nhiệm vụ buồng phòng">
      <label>Trạng thái<select aria-label="Lọc trạng thái nhiệm vụ" value={filters.status} onChange={(event) => onFilterChange('status', event.target.value)}><option value="">Tất cả</option>{taskStatuses.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Loại công việc<select aria-label="Lọc loại công việc" value={filters.taskType} onChange={(event) => onFilterChange('taskType', event.target.value)}><option value="">Tất cả</option>{taskTypes.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Ưu tiên<select aria-label="Lọc độ ưu tiên" value={filters.priority} onChange={(event) => onFilterChange('priority', event.target.value)}><option value="">Tất cả</option>{taskPriorities.map((value) => <option key={value}>{value}</option>)}</select></label>
      {role === 'HOUSEKEEPING' && <label className="operations-front-desk__checkbox"><input type="checkbox" checked={filters.mine} onChange={(event) => onFilterChange('mine', event.target.checked)} /> Nhiệm vụ của tôi</label>}
    </section>
    {tasks.length === 0 ? <EmptyState title="Chưa có nhiệm vụ" message="Các nhiệm vụ dọn phòng được giao sẽ xuất hiện tại đây." /> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Phòng</th><th>Nhiệm vụ</th><th>Ưu tiên</th><th>Người phụ trách</th><th>Hạn</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{tasks.map((task) => <tr key={task.id}><td>{task.roomNumber} · {task.roomName}</td><td>{task.taskType}</td><td>{task.priority}</td><td>{formatAssignee(task.assignedTo)}</td><td>{task.dueAt ? new Date(task.dueAt).toLocaleString() : '—'}</td><td>{task.status}</td><td>{task.status === 'PENDING' && <button className="button button--small button--navy" disabled={updatingId === task.id} onClick={() => onUpdate(task, 'IN_PROGRESS')}>Bắt đầu dọn</button>}{task.status === 'IN_PROGRESS' && <button className="button button--small button--copper" disabled={updatingId === task.id} onClick={() => onUpdate(task, 'COMPLETED')}>Hoàn tất</button>}</td></tr>)}</tbody></table></div>}
  </>
}

export default function OperationsDashboardPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const location = useLocation()
  const role = String(user?.role ?? '').toUpperCase()
  const housekeepingPath = location.pathname.endsWith('/housekeeping')
  const housekeepingOnly = role === 'HOUSEKEEPING'
  const housekeepingManager = housekeepingPath && ['MANAGER', 'ADMIN'].includes(role)
  const allowedHousekeepingRole = ['HOUSEKEEPING', 'MANAGER', 'ADMIN'].includes(role)
  const needsReception = !housekeepingPath && role !== 'HOUSEKEEPING'
  const needsTasks = role === 'HOUSEKEEPING' || (!housekeepingPath && ['MANAGER', 'ADMIN'].includes(role))
  const [reception, setReception] = useState(null)
  const [tasks, setTasks] = useState(null)
  const [taskFilters, setTaskFilters] = useState({ status: '', taskType: '', priority: '', mine: role === 'HOUSEKEEPING' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadedViewKey, setLoadedViewKey] = useState('')
  const [updatingId, setUpdatingId] = useState('')
  const requestIdRef = useRef(0)
  const currentViewKeyRef = useRef('')
  const loadRef = useRef(null)
  const viewKey = JSON.stringify({ role, needsReception, needsTasks, taskFilters })
  currentViewKeyRef.current = viewKey
  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const requestViewKey = viewKey
    setLoading(true); setError('')
    try {
      const taskParams = { mine: role === 'HOUSEKEEPING' && taskFilters.mine }
      if (taskFilters.status) taskParams.status = taskFilters.status
      if (taskFilters.taskType) taskParams.taskType = taskFilters.taskType
      if (taskFilters.priority) taskParams.priority = taskFilters.priority
      const [overview, taskList] = await Promise.all([needsReception ? api.operations.getReceptionOverview() : Promise.resolve(null), needsTasks ? api.operations.getHousekeepingTasks(taskParams) : Promise.resolve(null)])
      if (requestId !== requestIdRef.current || requestViewKey !== currentViewKeyRef.current) return
      setReception(overview); setTasks(taskList); setLoadedViewKey(requestViewKey)
    } catch (reason) {
      if (requestId === requestIdRef.current && requestViewKey === currentViewKeyRef.current) {
        setError(getErrorMessage(reason, 'Không thể tải dữ liệu vận hành.'))
        setLoadedViewKey(requestViewKey)
      }
    } finally {
      if (requestId === requestIdRef.current && requestViewKey === currentViewKeyRef.current) setLoading(false)
    }
  }, [needsReception, needsTasks, role, taskFilters, viewKey])
  loadRef.current = load
  useEffect(() => {
    load()
    return () => { requestIdRef.current += 1 }
  }, [load])
  const onTaskFilterChange = (key, value) => setTaskFilters((current) => ({ ...current, [key]: value }))
  const update = async (task, status) => {
    setUpdatingId(task.id)
    try { await api.operations.updateHousekeepingTaskStatus(task.id, { status }); showToast(status === 'COMPLETED' ? 'Đã hoàn tất nhiệm vụ.' : 'Đã bắt đầu dọn phòng.'); await loadRef.current?.() }
    catch (reason) { showToast(getErrorMessage(reason, 'Không thể cập nhật nhiệm vụ.'), 'error') }
    finally { setUpdatingId('') }
  }
  if (housekeepingPath && !allowedHousekeepingRole) return <Navigate to="/forbidden" replace />
  if (housekeepingManager) return <Suspense fallback={<div className="admin-page"><LoadingState label="Đang tải công việc buồng phòng…" /></div>}><HousekeepingManagerView /></Suspense>
  if (error && loadedViewKey === viewKey) return <div className="admin-page"><ErrorState message={error} onRetry={load} /></div>
  if (loading || loadedViewKey !== viewKey) return <div className="admin-page"><LoadingState label="Đang tải dữ liệu vận hành…" /></div>
  if (housekeepingOnly) return <div className="admin-page"><HousekeepingView tasks={tasks ?? []} onUpdate={update} updatingId={updatingId} filters={taskFilters} onFilterChange={onTaskFilterChange} role={role} currentUserId={user?.id} /></div>
  return <div className="admin-page"><ReceptionView data={reception} />{needsTasks && <HousekeepingView tasks={tasks ?? []} onUpdate={update} updatingId={updatingId} filters={taskFilters} onFilterChange={onTaskFilterChange} role={role} currentUserId={user?.id} />}</div>
}
