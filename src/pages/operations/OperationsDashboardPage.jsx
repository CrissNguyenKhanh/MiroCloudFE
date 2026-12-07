import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'

const HousekeepingManagerView = lazy(() => import('./OperationsHousekeepingManagerPage'))

function Section({ title, rows, empty }) {
  return <section className="admin-panel operations-section"><h2>{title}</h2>{rows.length === 0 ? <p>{empty}</p> :
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>MÃ£ booking</th><th>PhÃ²ng</th><th>Nháº­n phÃ²ng</th><th>Tráº£ phÃ²ng</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id ?? row.stayId}><td>{row.bookingCode}</td><td>{row.roomNumber} Â· {row.roomName}</td><td>{row.checkInDate}</td><td>{row.checkOutDate}</td></tr>)}</tbody></table></div>}</section>
}

function ReceptionView({ data }) {
  return <>
    <div className="admin-page__header"><div><span className="eyebrow">Váº¬N HÃ€NH Â· {data.date}</span><h1>Tá»•ng quan lá»… tÃ¢n</h1><p>KhÃ¡ch Ä‘áº¿n, khÃ¡ch tráº£ phÃ²ng vÃ  booking sáº¯p tá»›i.</p></div></div>
    <div className="metric-grid"><article><small>KhÃ¡ch Ä‘áº¿n hÃ´m nay</small><strong>{data.arrivalCount ?? data.arrivalsToday.length}</strong></article><article><small>KhÃ¡ch tráº£ phÃ²ng</small><strong>{data.departureCount ?? data.departuresToday.length}</strong></article><article><small>Booking sáº¯p tá»›i</small><strong>{data.pendingBookingCount ?? data.pendingBookings.length}</strong></article><article><small>Äang lÆ°u trÃº</small><strong>{data.inHouseCount}</strong></article></div>
    <Section title="KhÃ¡ch sáº¯p Ä‘áº¿n" rows={data.arrivalsToday} empty="KhÃ´ng cÃ³ khÃ¡ch Ä‘áº¿n hÃ´m nay." />
    <Section title="KhÃ¡ch sáº¯p tráº£ phÃ²ng" rows={data.departuresToday} empty="KhÃ´ng cÃ³ khÃ¡ch tráº£ phÃ²ng hÃ´m nay." />
    <Section title="Booking cáº§n xá»­ lÃ½" rows={data.pendingBookings} empty="KhÃ´ng cÃ³ booking sáº¯p tá»›i." />
  </>
}

const taskTypes = ['CHECKOUT_CLEAN', 'STAY_OVER', 'DEEP_CLEAN', 'INSPECTION']
const taskPriorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT']
const taskStatuses = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

function HousekeepingView({ tasks, onUpdate, updatingId, filters, onFilterChange, role }) {
  const grouped = useMemo(() => Object.fromEntries(['PENDING', 'IN_PROGRESS', 'COMPLETED'].map((status) => [status, tasks.filter((task) => task.status === status)])), [tasks])
  return <>
    <div className="admin-page__header"><div><span className="eyebrow">Váº¬N HÃ€NH Â· BUá»’NG PHÃ’NG</span><h1>Nhiá»‡m vá»¥ dá»n phÃ²ng</h1><p>Nháº­n nhiá»‡m vá»¥ vÃ  cáº­p nháº­t tráº¡ng thÃ¡i phÃ²ng.</p></div></div>
    <div className="metric-grid">{Object.entries(grouped).map(([status, list]) => <article key={status}><small>{status}</small><strong>{list.length}</strong></article>)}</div>
    <section className="operations-front-desk__filters operations-housekeeping__filters" aria-label="Bá»™ lá»c nhiá»‡m vá»¥ buá»“ng phÃ²ng">
      <label>Tráº¡ng thÃ¡i<select aria-label="Lá»c tráº¡ng thÃ¡i nhiá»‡m vá»¥" value={filters.status} onChange={(event) => onFilterChange('status', event.target.value)}><option value="">Táº¥t cáº£</option>{taskStatuses.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Loáº¡i cÃ´ng viá»‡c<select aria-label="Lá»c loáº¡i cÃ´ng viá»‡c" value={filters.taskType} onChange={(event) => onFilterChange('taskType', event.target.value)}><option value="">Táº¥t cáº£</option>{taskTypes.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Æ¯u tiÃªn<select aria-label="Lá»c Ä‘á»™ Æ°u tiÃªn" value={filters.priority} onChange={(event) => onFilterChange('priority', event.target.value)}><option value="">Táº¥t cáº£</option>{taskPriorities.map((value) => <option key={value}>{value}</option>)}</select></label>
      {role === 'HOUSEKEEPING' && <label className="operations-front-desk__checkbox"><input type="checkbox" checked={filters.mine} onChange={(event) => onFilterChange('mine', event.target.checked)} /> Nhiá»‡m vá»¥ cá»§a tÃ´i</label>}
    </section>
    {tasks.length === 0 ? <EmptyState title="ChÆ°a cÃ³ nhiá»‡m vá»¥" message="CÃ¡c nhiá»‡m vá»¥ dá»n phÃ²ng Ä‘Æ°á»£c giao sáº½ xuáº¥t hiá»‡n táº¡i Ä‘Ã¢y." /> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>PhÃ²ng</th><th>Nhiá»‡m vá»¥</th><th>Æ¯u tiÃªn</th><th>Háº¡n</th><th>Tráº¡ng thÃ¡i</th><th>Thao tÃ¡c</th></tr></thead><tbody>{tasks.map((task) => <tr key={task.id}><td>{task.roomNumber} Â· {task.roomName}</td><td>{task.taskType}</td><td>{task.priority}</td><td>{task.dueAt ? new Date(task.dueAt).toLocaleString() : 'â€”'}</td><td>{task.status}</td><td>{task.status === 'PENDING' && <button className="button button--small button--navy" disabled={updatingId === task.id} onClick={() => onUpdate(task, 'IN_PROGRESS')}>Báº¯t Ä‘áº§u dá»n</button>}{task.status === 'IN_PROGRESS' && <button className="button button--small button--copper" disabled={updatingId === task.id} onClick={() => onUpdate(task, 'COMPLETED')}>HoÃ n táº¥t</button>}</td></tr>)}</tbody></table></div>}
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
  const [updatingId, setUpdatingId] = useState('')
  const requestIdRef = useRef(0)
  const currentViewKeyRef = useRef('')
  const loadRef = useRef(null)
  currentViewKeyRef.current = JSON.stringify({ role, needsReception, needsTasks, taskFilters })
  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const requestViewKey = JSON.stringify({ role, needsReception, needsTasks, taskFilters })
    setLoading(true); setError('')
    try {
      const taskParams = { mine: role === 'HOUSEKEEPING' && taskFilters.mine }
      if (taskFilters.status) taskParams.status = taskFilters.status
      if (taskFilters.taskType) taskParams.taskType = taskFilters.taskType
      if (taskFilters.priority) taskParams.priority = taskFilters.priority
      const [overview, taskList] = await Promise.all([needsReception ? api.operations.getReceptionOverview() : Promise.resolve(null), needsTasks ? api.operations.getHousekeepingTasks(taskParams) : Promise.resolve(null)])
      if (requestId !== requestIdRef.current || requestViewKey !== currentViewKeyRef.current) return
      setReception(overview); setTasks(taskList)
    } catch (reason) {
      if (requestId === requestIdRef.current && requestViewKey === currentViewKeyRef.current) {
        setError(getErrorMessage(reason, 'Could not load operations data.'))
      }
    } finally {
      if (requestId === requestIdRef.current && requestViewKey === currentViewKeyRef.current) setLoading(false)
    }
  }, [needsReception, needsTasks, role, taskFilters])
  loadRef.current = load
  useEffect(() => {
    load()
    return () => { requestIdRef.current += 1 }
  }, [load])
  const onTaskFilterChange = (key, value) => setTaskFilters((current) => ({ ...current, [key]: value }))
  const update = async (task, status) => {
    setUpdatingId(task.id)
    try { await api.operations.updateHousekeepingTaskStatus(task.id, { status }); showToast(status === 'COMPLETED' ? 'Task completed.' : 'Housekeeping task started.'); await loadRef.current?.() }
    catch (reason) { showToast(getErrorMessage(reason, 'KhÃ´ng thá»ƒ cáº­p nháº­t nhiá»‡m vá»¥.'), 'error') }
    finally { setUpdatingId('') }
  }
  if (housekeepingPath && !allowedHousekeepingRole) return <Navigate to="/forbidden" replace />
  if (housekeepingManager) return <Suspense fallback={<div className="admin-page"><LoadingState label="Äang táº£i cÃ´ng viá»‡c buá»“ng phÃ²ngâ€¦" /></div>}><HousekeepingManagerView /></Suspense>
  if (loading) return <div className="admin-page"><LoadingState label="Äang táº£i dá»¯ liá»‡u váº­n hÃ nhâ€¦" /></div>
  if (error) return <div className="admin-page"><ErrorState message={error} onRetry={load} /></div>
  if (housekeepingOnly) return <div className="admin-page"><HousekeepingView tasks={tasks ?? []} onUpdate={update} updatingId={updatingId} filters={taskFilters} onFilterChange={onTaskFilterChange} role={role} /></div>
  return <div className="admin-page"><ReceptionView data={reception} />{needsTasks && <HousekeepingView tasks={tasks ?? []} onUpdate={update} updatingId={updatingId} filters={taskFilters} onFilterChange={onTaskFilterChange} role={role} />}</div>
}
