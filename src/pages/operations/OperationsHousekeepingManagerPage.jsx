import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { getLocaleTag } from '../../i18n/format'
import { addDays, todayISO } from '../../utils/date'
import { loadRoomBookingWarnings } from './bookingWarnings'

const taskTypes = ['CHECKOUT_CLEAN', 'STAY_OVER', 'DEEP_CLEAN', 'INSPECTION']
const taskPriorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT']
const taskStatuses = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

export default function OperationsHousekeepingManagerPage() {
  const { t, i18n } = useTranslation('operations')
  const locale = getLocaleTag(i18n.resolvedLanguage)
  const { user: currentUser } = useAuth()
  const { showToast } = useToast()
  const [tasks, setTasks] = useState([])
  const [rooms, setRooms] = useState([])
  const [staffMembers, setStaffMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [taskType, setTaskType] = useState('')
  const [priority, setPriority] = useState('')
  const [assignedFilter, setAssignedFilter] = useState('ALL')
  const [assigneeSearch, setAssigneeSearch] = useState('')
  const [modal, setModal] = useState('')
  const [editingTask, setEditingTask] = useState(null)
  const [busy, setBusy] = useState(false)
  const [bookingWarnings, setBookingWarnings] = useState([])
  const [warningLoading, setWarningLoading] = useState(false)
  const [warningError, setWarningError] = useState('')
  const [form, setForm] = useState({ roomId: '', taskType: 'STAY_OVER', priority: 'NORMAL', assignedTo: '', dueAt: '', notes: '' })
  const dialogRef = useDialogAccessibility({ open: Boolean(modal), onClose: () => setModal(''), closeDisabled: busy })
  const requestIdRef = useRef(0)
  const warningRequestIdRef = useRef(0)
  const filtersRef = useRef(null)
  const filtersKeyRef = useRef('')
  const filters = { status, taskType, priority, assignedFilter, assigneeSearch }
  const filtersKey = JSON.stringify(filters)
  filtersRef.current = filters
  filtersKeyRef.current = filtersKey

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const queryKey = filtersKeyRef.current
    const current = filtersRef.current
    const params = {}
    if (current.status) params.status = current.status
    if (current.taskType) params.taskType = current.taskType
    if (current.priority) params.priority = current.priority
    if (current.assignedFilter === 'UNASSIGNED') params.assignedTo = 'UNASSIGNED'
    if (current.assignedFilter === 'SPECIFIC' && current.assigneeSearch.trim()) params.assignedTo = current.assigneeSearch.trim()
    setLoading(true); setError('')
    try {
      const [taskRows, roomResult, staffResult] = await Promise.all([
        api.operations.getHousekeepingTasks(params),
        api.operations.getOperationRooms(),
        api.operations.getHousekeepingStaff?.().catch(() => []) ?? Promise.resolve([]),
      ])
      if (requestId !== requestIdRef.current || queryKey !== filtersKeyRef.current) return
      setTasks(taskRows)
      setRooms(roomResult.rooms ?? [])
      const apiStaff = Array.isArray(staffResult)
        ? staffResult.filter((item) => item?.id)
        : []
      setStaffMembers(apiStaff)
    } catch (reason) {
      if (requestId === requestIdRef.current && queryKey === filtersKeyRef.current) {
        setError(getErrorMessage(reason, t('housekeepingManager.loadError')))
      }
    } finally {
      if (requestId === requestIdRef.current && queryKey === filtersKeyRef.current) setLoading(false)
    }
  }, [t])

  useEffect(() => {
    load()
    return () => { requestIdRef.current += 1 }
  }, [assignedFilter, assigneeSearch, load, priority, status, taskType])

  const warningStartDate = form.dueAt ? form.dueAt.slice(0, 10) : todayISO()
  const warningEndDate = addDays(warningStartDate, 1)
  useEffect(() => {
    const requestId = ++warningRequestIdRef.current
    if (modal !== 'create' || !form.roomId) {
      setBookingWarnings([]); setWarningError(''); setWarningLoading(false)
      return () => { warningRequestIdRef.current += 1 }
    }
    setBookingWarnings([]); setWarningError(''); setWarningLoading(true)
    loadRoomBookingWarnings(api, form.roomId, warningStartDate, warningEndDate)
      .then((warnings) => { if (requestId === warningRequestIdRef.current) setBookingWarnings(warnings) })
      .catch(() => { if (requestId === warningRequestIdRef.current) setWarningError(t('common.scheduleCheckError')) })
      .finally(() => { if (requestId === warningRequestIdRef.current) setWarningLoading(false) })
    return () => { if (requestId === warningRequestIdRef.current) warningRequestIdRef.current += 1 }
  }, [modal, form.roomId, warningStartDate, warningEndDate, t])

  const staffOptions = useMemo(() => {
    const byId = new Map()
    for (const member of staffMembers) {
      const roleKey = String(member.role ?? 'HOUSEKEEPING').toUpperCase()
      const roleLabel = t(`enums.roles.${roleKey}`, { defaultValue: roleKey })
      byId.set(member.id, {
        id: member.id,
        label: `${member.fullName || t('common.staffFallback', { id: String(member.id).slice(0, 8) })} (${roleLabel})`,
      })
    }
    if (currentUser?.id && !byId.has(currentUser.id)) {
      const roleKey = String(currentUser.role ?? '').toUpperCase()
      const roleLabel = t(`enums.roles.${roleKey}`, { defaultValue: roleKey })
      byId.set(currentUser.id, {
        id: currentUser.id,
        label: `${currentUser.fullName || currentUser.email || t('common.me')} (${roleLabel})`,
      })
    }
    for (const task of tasks) {
      if (task.assignedTo && !byId.has(task.assignedTo)) {
        byId.set(task.assignedTo, {
          id: task.assignedTo,
          label: t('common.staffFallback', { id: String(task.assignedTo).slice(0, 8) }),
        })
      }
    }
    return [...byId.values()]
  }, [currentUser, staffMembers, t, tasks])

  const formatAssignee = (assignedTo) => {
    if (!assignedTo) return t('common.unassigned')
    return staffOptions.find((item) => item.id === assignedTo)?.label ?? t('common.staffFallback', { id: String(assignedTo).slice(0, 8) })
  }

  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const openCreate = () => {
    setEditingTask(null)
    setForm({ roomId: rooms[0]?.id ?? '', taskType: 'STAY_OVER', priority: 'NORMAL', assignedTo: '', dueAt: '', notes: '' })
    setModal('create')
  }
  const openAssign = (task) => {
    setEditingTask(task)
    setForm({
      roomId: task.roomId, taskType: task.taskType, priority: task.priority,
      assignedTo: task.assignedTo ?? '', dueAt: task.dueAt ? new Date(task.dueAt).toISOString().slice(0, 16) : '', notes: task.notes ?? '',
    })
    setModal('assign')
  }
  const saveTask = async (event) => {
    event.preventDefault()
    if (!form.roomId && modal === 'create') return
    const payload = {
      taskType: form.taskType, priority: form.priority, assignedTo: form.assignedTo.trim() || null,
      dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : null, notes: form.notes.trim() || null,
    }
    setBusy(true)
    try {
      let createdTask
      if (modal === 'create') createdTask = await api.operations.createHousekeepingTask({ ...payload, roomId: form.roomId })
      else await api.operations.assignHousekeepingTask(editingTask.id, { assignedTo: payload.assignedTo, priority: payload.priority })
      const warnings = createdTask?.warnings ?? []
      if (warnings.length) {
        const items = warnings
          .map((item) => `${item.warningType === 'ARRIVING' ? t('common.warningArrivingShort') : t('common.warningOccupiedShort')} (${item.bookingCode})`)
          .join(', ')
        showToast(t('housekeepingManager.toastWarning', { items }), 'info')
      } else {
        showToast(modal === 'create' ? t('housekeepingManager.toastCreated') : t('housekeepingManager.toastAssigned'))
      }
      setModal('')
      await load()
    } catch (reason) {
      showToast(getErrorMessage(reason, t('housekeepingManager.toastSaveError')), 'error')
    } finally {
      setBusy(false)
    }
  }
  const cancelTask = async (task) => {
    setBusy(true)
    try {
      await api.operations.updateHousekeepingTaskStatus(task.id, { status: 'CANCELLED' })
      showToast(t('housekeepingManager.toastCancelled'))
      await load()
    } catch (reason) {
      showToast(getErrorMessage(reason, t('housekeepingManager.toastCancelError')), 'error')
    } finally {
      setBusy(false)
    }
  }

  return <div className="admin-page operations-housekeeping-manager">
    <div className="admin-page__header">
      <div>
        <span className="eyebrow">{t('common.eyebrowWorkManager')}</span>
        <h1>{t('housekeepingManager.title')}</h1>
        <p>{t('housekeepingManager.subtitle')}</p>
      </div>
      <button className="button button--primary" type="button" onClick={openCreate}>{t('housekeepingManager.createButton')}</button>
    </div>
    <section className="operations-front-desk__filters" aria-label={t('housekeepingManager.filtersAria')}>
      <label>{t('housekeepingManager.filterStatus')}<select aria-label={t('housekeepingManager.filterStatusAria')} value={status} onChange={(event) => setStatus(event.target.value)}><option value="">{t('common.all')}</option>{taskStatuses.map((value) => <option key={value} value={value}>{t(`enums.taskStatus.${value}`, { defaultValue: value })}</option>)}</select></label>
      <label>{t('housekeepingManager.filterTaskType')}<select aria-label={t('housekeepingManager.filterTaskTypeAria')} value={taskType} onChange={(event) => setTaskType(event.target.value)}><option value="">{t('common.all')}</option>{taskTypes.map((value) => <option key={value} value={value}>{t(`enums.taskType.${value}`, { defaultValue: value })}</option>)}</select></label>
      <label>{t('housekeepingManager.filterPriority')}<select aria-label={t('housekeepingManager.filterPriorityAria')} value={priority} onChange={(event) => setPriority(event.target.value)}><option value="">{t('common.all')}</option>{taskPriorities.map((value) => <option key={value} value={value}>{t(`enums.priority.${value}`, { defaultValue: value })}</option>)}</select></label>
      <label>{t('housekeepingManager.filterAssigneeGroup')}<select aria-label={t('housekeepingManager.filterAssigneeGroupAria')} value={assignedFilter} onChange={(event) => setAssignedFilter(event.target.value)}><option value="ALL">{t('common.all')}</option><option value="UNASSIGNED">{t('common.unassigned')}</option><option value="SPECIFIC">{t('housekeepingManager.filterAssigneeSpecific')}</option></select></label>
      {assignedFilter === 'SPECIFIC' && <label>{t('housekeepingManager.filterStaffLabel')}<select aria-label={t('housekeepingManager.filterStaffAria')} value={assigneeSearch} onChange={(event) => setAssigneeSearch(event.target.value)}><option value="">{t('common.selectStaffPlaceholder')}</option>{staffOptions.map((staff) => <option key={staff.id} value={staff.id}>{staff.label}</option>)}</select></label>}
    </section>
    {error && <ErrorState message={error} onRetry={load} />}
    {loading && <LoadingState label={t('housekeepingManager.loading')} />}
    {!loading && !error && tasks.length === 0 && <EmptyState title={t('housekeepingManager.emptyTitle')} message={t('housekeepingManager.emptyMessage')} />}
    {!loading && !error && tasks.length > 0 && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{t('housekeepingManager.colRoom')}</th><th>{t('housekeepingManager.colWork')}</th><th>{t('housekeepingManager.colPriority')}</th><th>{t('housekeepingManager.colAssignee')}</th><th>{t('housekeepingManager.colDue')}</th><th>{t('housekeepingManager.colStatus')}</th><th>{t('housekeepingManager.colAction')}</th></tr></thead><tbody>
      {tasks.map((task) => <tr key={task.id}><td>{task.roomNumber} · {task.roomName} · {t('common.floorShort', { floor: task.floor ?? '—' })}</td><td>{t(`enums.taskType.${task.taskType}`, { defaultValue: task.taskType })}</td><td>{t(`enums.priority.${task.priority}`, { defaultValue: task.priority })}</td><td>{formatAssignee(task.assignedTo)}</td><td>{task.dueAt ? new Date(task.dueAt).toLocaleString(locale) : '—'}</td><td>{t(`enums.taskStatus.${task.status}`, { defaultValue: task.status })}</td><td className="operations-housekeeping__actions">{['PENDING', 'IN_PROGRESS'].includes(task.status) && <><button className="button button--small button--outline" type="button" disabled={busy} onClick={() => openAssign(task)}>{t('housekeepingManager.assignButton')}</button><button className="button button--small button--danger" type="button" disabled={busy} onClick={() => cancelTask(task)}>{t('housekeepingManager.cancelButton')}</button></>}</td></tr>)}
    </tbody></table></div>}
    {modal && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setModal('') }}><section ref={dialogRef} tabIndex={-1} className="operations-detail operations-housekeeping__dialog" role="dialog" aria-modal="true" aria-labelledby="housekeeping-task-dialog-title"><button className="operations-detail__close" type="button" disabled={busy} onClick={() => setModal('')} aria-label={t('housekeepingManager.dialogCloseAria')}>×</button><span className="eyebrow">{t('housekeepingManager.dialogEyebrow')}</span><h2 id="housekeeping-task-dialog-title">{modal === 'create' ? t('housekeepingManager.dialogCreateTitle') : t('housekeepingManager.dialogAssignTitle', { room: editingTask?.roomNumber })}</h2><form onSubmit={saveTask} className="operations-housekeeping__form">
      {modal === 'create' && <label>{t('housekeepingManager.fieldRoom')}<select required value={form.roomId} onChange={(event) => updateForm('roomId', event.target.value)}><option value="">{t('common.selectRoom')}</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.roomNumber} · {room.name}</option>)}</select></label>}
      {modal === 'create' && <label>{t('housekeepingManager.fieldTaskType')}<select value={form.taskType} onChange={(event) => updateForm('taskType', event.target.value)}>{taskTypes.map((value) => <option key={value} value={value}>{t(`enums.taskType.${value}`, { defaultValue: value })}</option>)}</select></label>}
      {modal === 'create' && <label>{t('housekeepingManager.fieldDueAt')}<input type="datetime-local" value={form.dueAt} onChange={(event) => updateForm('dueAt', event.target.value)} /></label>}{warningLoading && <p className="inline-notice" role="status">{t('common.checkingSchedule')}</p>}{warningError && <p className="inline-notice inline-notice--warning" role="alert">{warningError}</p>}{bookingWarnings.length > 0 && <div className="inline-notice inline-notice--warning" role="alert"><strong>{t('housekeepingManager.warningTitle')}</strong><ul>{bookingWarnings.map((item) => <li key={item.bookingId}>{item.warningType === 'ARRIVING' ? t('common.warningArriving') : t('common.warningOccupied')} - {item.bookingCode} ({item.checkInDate} - {item.checkOutDate})</li>)}</ul></div>}
      <label>{t('housekeepingManager.fieldPriority')}<select value={form.priority} onChange={(event) => updateForm('priority', event.target.value)}>{taskPriorities.map((value) => <option key={value} value={value}>{t(`enums.priority.${value}`, { defaultValue: value })}</option>)}</select></label>
      <label>{t('housekeepingManager.fieldAssignee')}<select aria-label={t('housekeepingManager.fieldAssigneeAria')} value={form.assignedTo} onChange={(event) => updateForm('assignedTo', event.target.value)}><option value="">{t('common.unassigned')}</option>{staffOptions.map((staff) => <option key={staff.id} value={staff.id}>{staff.label}</option>)}</select></label>
      {modal === 'create' && <label>{t('housekeepingManager.fieldNotes')}<textarea value={form.notes} onChange={(event) => updateForm('notes', event.target.value)} rows={3} /></label>}
      <div className="operations-detail__actions"><button className="button button--outline" type="button" disabled={busy} onClick={() => setModal('')}>{t('common.close')}</button><button className="button button--primary" type="submit" disabled={busy}>{busy ? t('common.saving') : modal === 'create' ? t('housekeepingManager.createButton') : t('housekeepingManager.saveAssignButton')}</button></div>
    </form></section></div>}
  </div>
}
