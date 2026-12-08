import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { getLocaleTag } from '../../i18n/format'

const HousekeepingManagerView = lazy(() => import('./OperationsHousekeepingManagerPage'))

function Section({ title, rows, empty, t }) {
  return <section className="admin-panel operations-section"><h2>{title}</h2>{rows.length === 0 ? <p>{empty}</p> :
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{t('dashboard.colBookingCode')}</th><th>{t('dashboard.colRoom')}</th><th>{t('dashboard.colCheckIn')}</th><th>{t('dashboard.colCheckOut')}</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id ?? row.stayId}><td>{row.bookingCode}</td><td>{row.roomNumber} · {row.roomName}</td><td>{row.checkInDate}</td><td>{row.checkOutDate}</td></tr>)}</tbody></table></div>}</section>
}

function ReceptionView({ data, t }) {
  return <>
    <div className="admin-page__header"><div><span className="eyebrow">{t('dashboard.eyebrowDate', { date: data.date })}</span><h1>{t('dashboard.title')}</h1><p>{t('dashboard.subtitle')}</p></div></div>
    <div className="metric-grid"><article><small>{t('dashboard.metricArrivals')}</small><strong>{data.arrivalCount ?? data.arrivalsToday.length}</strong></article><article><small>{t('dashboard.metricDepartures')}</small><strong>{data.departureCount ?? data.departuresToday.length}</strong></article><article><small>{t('dashboard.metricPending')}</small><strong>{data.pendingBookingCount ?? data.pendingBookings.length}</strong></article><article><small>{t('dashboard.metricInHouse')}</small><strong>{data.inHouseCount}</strong></article></div>
    <Section title={t('dashboard.sectionArrivals')} rows={data.arrivalsToday} empty={t('dashboard.emptyArrivals')} t={t} />
    <Section title={t('dashboard.sectionDepartures')} rows={data.departuresToday} empty={t('dashboard.emptyDepartures')} t={t} />
    <Section title={t('dashboard.sectionPending')} rows={data.pendingBookings} empty={t('dashboard.emptyPending')} t={t} />
  </>
}

const taskTypes = ['CHECKOUT_CLEAN', 'STAY_OVER', 'DEEP_CLEAN', 'INSPECTION']
const taskPriorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT']
const taskStatuses = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

function HousekeepingView({ tasks, onUpdate, updatingId, filters, onFilterChange, role, currentUserId, t, locale }) {
  const grouped = useMemo(() => Object.fromEntries(['PENDING', 'IN_PROGRESS', 'COMPLETED'].map((status) => [status, tasks.filter((task) => task.status === status)])), [tasks])
  const formatAssignee = (assignedTo) => {
    if (!assignedTo) return t('common.unassigned')
    if (currentUserId && assignedTo === currentUserId) return t('common.me')
    return t('common.staffFallback', { id: String(assignedTo).slice(0, 8) })
  }
  return <>
    <div className="admin-page__header"><div><span className="eyebrow">{t('common.eyebrowHousekeeping')}</span><h1>{t('dashboard.hkTitle')}</h1><p>{t('dashboard.hkSubtitle')}</p></div></div>
    <div className="metric-grid">{Object.entries(grouped).map(([status, list]) => <article key={status}><small>{t(`enums.taskStatus.${status}`, { defaultValue: status })}</small><strong>{list.length}</strong></article>)}</div>
    <section className="operations-front-desk__filters operations-housekeeping__filters" aria-label={t('dashboard.hkFiltersAria')}>
      <label>{t('dashboard.filterStatus')}<select aria-label={t('dashboard.filterStatusAria')} value={filters.status} onChange={(event) => onFilterChange('status', event.target.value)}><option value="">{t('common.all')}</option>{taskStatuses.map((value) => <option key={value} value={value}>{t(`enums.taskStatus.${value}`, { defaultValue: value })}</option>)}</select></label>
      <label>{t('dashboard.filterTaskType')}<select aria-label={t('dashboard.filterTaskTypeAria')} value={filters.taskType} onChange={(event) => onFilterChange('taskType', event.target.value)}><option value="">{t('common.all')}</option>{taskTypes.map((value) => <option key={value} value={value}>{t(`enums.taskType.${value}`, { defaultValue: value })}</option>)}</select></label>
      <label>{t('dashboard.filterPriority')}<select aria-label={t('dashboard.filterPriorityAria')} value={filters.priority} onChange={(event) => onFilterChange('priority', event.target.value)}><option value="">{t('common.all')}</option>{taskPriorities.map((value) => <option key={value} value={value}>{t(`enums.priority.${value}`, { defaultValue: value })}</option>)}</select></label>
      {role === 'HOUSEKEEPING' && <label className="operations-front-desk__checkbox"><input type="checkbox" checked={filters.mine} onChange={(event) => onFilterChange('mine', event.target.checked)} /> {t('dashboard.filterMine')}</label>}
    </section>
    {tasks.length === 0 ? <EmptyState title={t('dashboard.emptyTasksTitle')} message={t('dashboard.emptyTasksMessage')} /> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{t('dashboard.colRoom')}</th><th>{t('dashboard.colTask')}</th><th>{t('dashboard.colPriority')}</th><th>{t('dashboard.colAssignee')}</th><th>{t('dashboard.colDue')}</th><th>{t('dashboard.colStatus')}</th><th>{t('dashboard.colAction')}</th></tr></thead><tbody>{tasks.map((task) => <tr key={task.id}><td>{task.roomNumber} · {task.roomName}</td><td>{t(`enums.taskType.${task.taskType}`, { defaultValue: task.taskType })}</td><td>{t(`enums.priority.${task.priority}`, { defaultValue: task.priority })}</td><td>{formatAssignee(task.assignedTo)}</td><td>{task.dueAt ? new Date(task.dueAt).toLocaleString(locale) : '—'}</td><td>{t(`enums.taskStatus.${task.status}`, { defaultValue: task.status })}</td><td>{task.status === 'PENDING' && <button className="button button--small button--navy" disabled={updatingId === task.id} onClick={() => onUpdate(task, 'IN_PROGRESS')}>{t('dashboard.startCleaning')}</button>}{task.status === 'IN_PROGRESS' && <button className="button button--small button--copper" disabled={updatingId === task.id} onClick={() => onUpdate(task, 'COMPLETED')}>{t('dashboard.completeTask')}</button>}</td></tr>)}</tbody></table></div>}
  </>
}

export default function OperationsDashboardPage() {
  const { t, i18n } = useTranslation('operations')
  const locale = getLocaleTag(i18n.resolvedLanguage)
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
        setError(getErrorMessage(reason, t('dashboard.loadError')))
        setLoadedViewKey(requestViewKey)
      }
    } finally {
      if (requestId === requestIdRef.current && requestViewKey === currentViewKeyRef.current) setLoading(false)
    }
  }, [needsReception, needsTasks, role, t, taskFilters, viewKey])
  loadRef.current = load
  useEffect(() => {
    load()
    return () => { requestIdRef.current += 1 }
  }, [load])
  const onTaskFilterChange = (key, value) => setTaskFilters((current) => ({ ...current, [key]: value }))
  const update = async (task, status) => {
    setUpdatingId(task.id)
    try {
      await api.operations.updateHousekeepingTaskStatus(task.id, { status })
      showToast(status === 'COMPLETED' ? t('dashboard.toastCompleted') : t('dashboard.toastStarted'))
      await loadRef.current?.()
    } catch (reason) {
      showToast(getErrorMessage(reason, t('dashboard.updateError')), 'error')
    } finally {
      setUpdatingId('')
    }
  }
  if (housekeepingPath && !allowedHousekeepingRole) return <Navigate to="/forbidden" replace />
  if (housekeepingManager) return <Suspense fallback={<div className="admin-page"><LoadingState label={t('dashboard.loadingHk')} /></div>}><HousekeepingManagerView /></Suspense>
  if (error && loadedViewKey === viewKey) return <div className="admin-page"><ErrorState message={error} onRetry={load} /></div>
  if (loading || loadedViewKey !== viewKey) return <div className="admin-page"><LoadingState label={t('dashboard.loading')} /></div>
  if (housekeepingOnly) return <div className="admin-page"><HousekeepingView tasks={tasks ?? []} onUpdate={update} updatingId={updatingId} filters={taskFilters} onFilterChange={onTaskFilterChange} role={role} currentUserId={user?.id} t={t} locale={locale} /></div>
  return <div className="admin-page"><ReceptionView data={reception} t={t} />{needsTasks && <HousekeepingView tasks={tasks ?? []} onUpdate={update} updatingId={updatingId} filters={taskFilters} onFilterChange={onTaskFilterChange} role={role} currentUserId={user?.id} t={t} locale={locale} />}</div>
}
