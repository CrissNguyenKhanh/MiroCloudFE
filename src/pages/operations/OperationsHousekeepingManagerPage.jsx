import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { addDays, todayISO } from '../../utils/date'
import { loadRoomBookingWarnings } from './bookingWarnings'

const taskTypes = ['CHECKOUT_CLEAN', 'STAY_OVER', 'DEEP_CLEAN', 'INSPECTION']
const taskPriorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT']
const taskStatuses = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

export default function OperationsHousekeepingManagerPage() {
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
  const [bookingWarnings, setBookingWarnings] = useState([]); const [warningLoading, setWarningLoading] = useState(false); const [warningError, setWarningError] = useState('')
  const [form, setForm] = useState({ roomId: '', taskType: 'STAY_OVER', priority: 'NORMAL', assignedTo: '', dueAt: '', notes: '' })
  const dialogRef = useDialogAccessibility({ open: Boolean(modal), onClose: () => setModal(''), closeDisabled: busy })
  const requestIdRef = useRef(0)
  const warningRequestIdRef = useRef(0)
  const filtersRef = useRef(null)
  const filtersKeyRef = useRef('')
  const filters = { status, taskType, priority, assignedFilter, assigneeSearch }
  const canListUsers = String(currentUser?.role ?? '').toUpperCase() === 'ADMIN'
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
      const [taskRows, roomResult, usersResult] = await Promise.all([
        api.operations.getHousekeepingTasks(params), api.operations.getOperationRooms(),
        canListUsers ? api.identity?.adminListUsers?.().catch(() => null) : null,
      ])
      if (requestId !== requestIdRef.current || queryKey !== filtersKeyRef.current) return
      setTasks(taskRows); setRooms(roomResult.rooms ?? [])
      const apiStaff = (usersResult?.data ?? []).filter(
        (item) =>
          String(item.status ?? '').toUpperCase() === 'ACTIVE' &&
          ['HOUSEKEEPING', 'MANAGER', 'ADMIN'].includes(String(item.role ?? '').toUpperCase()),
      )
      setStaffMembers(apiStaff)
    } catch (reason) {
      if (requestId === requestIdRef.current && queryKey === filtersKeyRef.current) {
        setError(getErrorMessage(reason, 'Không thể tải công việc buồng phòng.'))
      }
    } finally {
      if (requestId === requestIdRef.current && queryKey === filtersKeyRef.current) setLoading(false)
    }
  }, [canListUsers])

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
      .catch(() => { if (requestId === warningRequestIdRef.current) setWarningError('Kh\u00f4ng th\u1ec3 ki\u1ec3m tra l\u1ecbch ph\u00f2ng l\u00fac n\u00e0y.') })
      .finally(() => { if (requestId === warningRequestIdRef.current) setWarningLoading(false) })
    return () => { if (requestId === warningRequestIdRef.current) warningRequestIdRef.current += 1 }
  }, [modal, form.roomId, warningStartDate, warningEndDate])

  const staffOptions = useMemo(() => {
    const byId = new Map()
    for (const member of staffMembers) {
      byId.set(member.id, { id: member.id, label: `${member.fullName || member.email} (${String(member.role ?? '').toUpperCase()})` })
    }
    if (currentUser?.id && !byId.has(currentUser.id)) {
      byId.set(currentUser.id, { id: currentUser.id, label: `${currentUser.fullName || currentUser.email || 'Tôi'} (${String(currentUser.role ?? '').toUpperCase()})` })
    }
    for (const task of tasks) {
      if (task.assignedTo && !byId.has(task.assignedTo)) {
        byId.set(task.assignedTo, { id: task.assignedTo, label: `Nhân viên #${String(task.assignedTo).slice(0, 8)}` })
      }
    }
    return [...byId.values()]
  }, [currentUser, staffMembers, tasks])

  const formatAssignee = (assignedTo) => {
    if (!assignedTo) return 'Chưa phân công'
    return staffOptions.find((item) => item.id === assignedTo)?.label ?? `Nhân viên #${String(assignedTo).slice(0, 8)}`
  }

  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const openCreate = () => {
    setEditingTask(null)
    setForm({ roomId: rooms[0]?.id ?? '', taskType: 'STAY_OVER', priority: 'NORMAL', assignedTo: '', dueAt: '', notes: '' })
    setModal('create')
  }
  const openAssign = (task) => {
    setEditingTask(task)
    setForm({ roomId: task.roomId, taskType: task.taskType, priority: task.priority,
      assignedTo: task.assignedTo ?? '', dueAt: task.dueAt ? new Date(task.dueAt).toISOString().slice(0, 16) : '', notes: task.notes ?? '' })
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
      if (warnings.length) showToast(`L\u01b0u \u00fd: ${warnings.map((item) => `${item.warningType === 'ARRIVING' ? 's\u1ebd nh\u1eadn ph\u00f2ng' : '\u0111ang l\u01b0u tr\u00fa'} (${item.bookingCode})`).join(', ')} trong ng\u00e0y l\u00e0m nhi\u1ec7m v\u1ee5.`, 'info')
      else showToast(modal === 'create' ? 'Đã tạo nhiệm vụ buồng phòng.' : 'Đã cập nhật phân công nhiệm vụ.')
      setModal('')
      await load()
    } catch (reason) { showToast(getErrorMessage(reason, 'Không thể lưu nhiệm vụ.'), 'error') }
    finally { setBusy(false) }
  }
  const cancelTask = async (task) => {
    setBusy(true)
    try {
      await api.operations.updateHousekeepingTaskStatus(task.id, { status: 'CANCELLED' })
      showToast('Đã hủy nhiệm vụ.')
      await load()
    } catch (reason) { showToast(getErrorMessage(reason, 'Không thể hủy nhiệm vụ.'), 'error') }
    finally { setBusy(false) }
  }

  return <div className="admin-page operations-housekeeping-manager">
    <div className="admin-page__header"><div><span className="eyebrow">VẬN HÀNH · QUẢN LÝ CÔNG VIỆC</span><h1>Nhiệm vụ buồng phòng</h1><p>Tạo, lọc và phân công công việc cho nhân viên.</p></div><button className="button button--primary" type="button" onClick={openCreate}>Tạo nhiệm vụ</button></div>
    <section className="operations-front-desk__filters" aria-label="Bộ lọc công việc buồng phòng">
      <label>Trạng thái<select aria-label="Lọc trạng thái nhiệm vụ" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Tất cả</option>{taskStatuses.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Loại công việc<select aria-label="Lọc loại công việc" value={taskType} onChange={(event) => setTaskType(event.target.value)}><option value="">Tất cả</option>{taskTypes.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Ưu tiên<select aria-label="Lọc độ ưu tiên" value={priority} onChange={(event) => setPriority(event.target.value)}><option value="">Tất cả</option>{taskPriorities.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Người được giao<select aria-label="Lọc người được giao" value={assignedFilter} onChange={(event) => setAssignedFilter(event.target.value)}><option value="ALL">Tất cả</option><option value="UNASSIGNED">Chưa phân công</option><option value="SPECIFIC">Chọn nhân viên</option></select></label>
      {assignedFilter === 'SPECIFIC' && <label>Nhân viên<select aria-label="Nhân viên được giao" value={assigneeSearch} onChange={(event) => setAssigneeSearch(event.target.value)}><option value="">-- Chọn nhân viên --</option>{staffOptions.map((staff) => <option key={staff.id} value={staff.id}>{staff.label}</option>)}</select></label>}
    </section>
    {error && <ErrorState message={error} onRetry={load} />}
    {loading && <LoadingState label="Đang tải công việc buồng phòng…" />}
    {!loading && !error && tasks.length === 0 && <EmptyState title="Chưa có nhiệm vụ" message="Tạo nhiệm vụ mới hoặc thử thay đổi bộ lọc." />}
    {!loading && !error && tasks.length > 0 && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Phòng</th><th>Công việc</th><th>Ưu tiên</th><th>Người phụ trách</th><th>Hạn</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
      {tasks.map((task) => <tr key={task.id}><td>{task.roomNumber} · {task.roomName} · tầng {task.floor ?? '—'}</td><td>{task.taskType}</td><td>{task.priority}</td><td>{formatAssignee(task.assignedTo)}</td><td>{task.dueAt ? new Date(task.dueAt).toLocaleString('vi-VN') : '—'}</td><td>{task.status}</td><td className="operations-housekeeping__actions">{['PENDING', 'IN_PROGRESS'].includes(task.status) && <><button className="button button--small button--outline" type="button" disabled={busy} onClick={() => openAssign(task)}>Phân công</button><button className="button button--small button--danger" type="button" disabled={busy} onClick={() => cancelTask(task)}>Hủy</button></>}</td></tr>)}
    </tbody></table></div>}
    {modal && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setModal('') }}><section ref={dialogRef} tabIndex={-1} className="operations-detail operations-housekeeping__dialog" role="dialog" aria-modal="true" aria-labelledby="housekeeping-task-dialog-title"><button className="operations-detail__close" type="button" disabled={busy} onClick={() => setModal('')} aria-label="Đóng biểu mẫu">×</button><span className="eyebrow">BUỒNG PHÒNG</span><h2 id="housekeeping-task-dialog-title">{modal === 'create' ? 'Tạo nhiệm vụ' : `Phân công ${editingTask?.roomNumber}`}</h2><form onSubmit={saveTask} className="operations-housekeeping__form">
      {modal === 'create' && <label>Phòng<select required value={form.roomId} onChange={(event) => updateForm('roomId', event.target.value)}><option value="">Chọn phòng</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.roomNumber} · {room.name}</option>)}</select></label>}
      {modal === 'create' && <label>Loại công việc<select value={form.taskType} onChange={(event) => updateForm('taskType', event.target.value)}>{taskTypes.map((value) => <option key={value}>{value}</option>)}</select></label>}
      {modal === 'create' && <label>Hạn hoàn thành<input type="datetime-local" value={form.dueAt} onChange={(event) => updateForm('dueAt', event.target.value)} /></label>}{warningLoading && <p className="inline-notice" role="status">{'\u0110ang ki\u1ec3m tra l\u1ecbch ph\u00f2ng...'}</p>}{warningError && <p className="inline-notice inline-notice--warning" role="alert">{warningError}</p>}{bookingWarnings.length > 0 && <div className="inline-notice inline-notice--warning" role="alert"><strong>{'\u26a0 L\u01b0u ý: ph\u00f2ng c\u00f3 booking trong ng\u00e0y l\u00e0m nhi\u1ec7m v\u1ee5.'}</strong><ul>{bookingWarnings.map((item) => <li key={item.bookingId}>{item.warningType === 'ARRIVING' ? 'D\u1ef1 ki\u1ebfn nh\u1eadn ph\u00f2ng' : '\u0110ang c\u00f3 kh\u00e1ch l\u01b0u tr\u00fa'} - {item.bookingCode} ({item.checkInDate} - {item.checkOutDate})</li>)}</ul></div>}
      <label>Độ ưu tiên<select value={form.priority} onChange={(event) => updateForm('priority', event.target.value)}>{taskPriorities.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Nhân viên phụ trách<select aria-label="Chọn nhân viên phụ trách" value={form.assignedTo} onChange={(event) => updateForm('assignedTo', event.target.value)}><option value="">Chưa phân công</option>{staffOptions.map((staff) => <option key={staff.id} value={staff.id}>{staff.label}</option>)}</select></label>
      {modal === 'create' && <label>Ghi chú<textarea value={form.notes} onChange={(event) => updateForm('notes', event.target.value)} rows={3} /></label>}
      <div className="operations-detail__actions"><button className="button button--outline" type="button" disabled={busy} onClick={() => setModal('')}>Đóng</button><button className="button button--primary" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : modal === 'create' ? 'Tạo nhiệm vụ' : 'Lưu phân công'}</button></div>
    </form></section></div>}
  </div>
}
