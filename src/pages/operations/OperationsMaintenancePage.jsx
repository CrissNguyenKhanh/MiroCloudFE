import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, getErrorMessage } from '../../api'
import { ErrorState, LoadingState, EmptyState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { todayISO, addDays } from '../../utils/date'
import { loadRoomBookingWarnings } from './bookingWarnings'

const roles = ['HOUSEKEEPING', 'RECEPTIONIST', 'MANAGER', 'ADMIN']
const managers = ['MANAGER', 'ADMIN']
const priorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT']
const statuses = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED']

export default function OperationsMaintenancePage() {
  const { t } = useTranslation('operations')
  const role = String(useAuth().user?.role ?? '').toUpperCase()
  const { showToast } = useToast()
  const [rows, setRows] = useState([])
  const [rooms, setRooms] = useState([])
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [updatingIds, setUpdatingIds] = useState(() => new Set())
  const [bookingWarnings, setBookingWarnings] = useState([])
  const [warningLoading, setWarningLoading] = useState(false)
  const [warningError, setWarningError] = useState('')
  const [form, setForm] = useState({ roomId: '', title: '', description: '', priority: 'NORMAL', blockStartDate: '', blockEndDate: '' })
  const requestIdRef = useRef(0)
  const currentFilterRef = useRef('')
  const loadRef = useRef(null)
  const warningRequestIdRef = useRef(0)
  currentFilterRef.current = JSON.stringify({ status, priority })
  const dialogRef = useDialogAccessibility({ open, onClose: () => setOpen(false), closeDisabled: busy })

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const filterKey = JSON.stringify({ status, priority })
    setLoading(true); setError('')
    try {
      const result = await api.operations.getMaintenanceRequests({ ...(status ? { status } : {}), ...(priority ? { priority } : {}) })
      if (requestId !== requestIdRef.current || filterKey !== currentFilterRef.current) return
      setRows(result)
    } catch (reason) {
      if (requestId === requestIdRef.current && filterKey === currentFilterRef.current) {
        setError(getErrorMessage(reason, t('maintenance.loadError')))
      }
    } finally {
      if (requestId === requestIdRef.current && filterKey === currentFilterRef.current) setLoading(false)
    }
  }, [priority, status, t])
  loadRef.current = load
  useEffect(() => { load(); return () => { requestIdRef.current += 1 } }, [load])

  const warningStartDate = form.blockStartDate || todayISO()
  const warningEndDate = form.blockEndDate && form.blockEndDate > warningStartDate ? form.blockEndDate : addDays(warningStartDate, 1)
  useEffect(() => {
    const requestId = ++warningRequestIdRef.current
    if (!open || !form.roomId || !warningStartDate || !warningEndDate) {
      setBookingWarnings([]); setWarningError(''); setWarningLoading(false)
      return () => { warningRequestIdRef.current += 1 }
    }
    setBookingWarnings([]); setWarningError(''); setWarningLoading(true)
    loadRoomBookingWarnings(api, form.roomId, warningStartDate, warningEndDate)
      .then((warnings) => { if (requestId === warningRequestIdRef.current) setBookingWarnings(warnings) })
      .catch(() => { if (requestId === warningRequestIdRef.current) setWarningError(t('common.scheduleCheckError')) })
      .finally(() => { if (requestId === warningRequestIdRef.current) setWarningLoading(false) })
    return () => { if (requestId === warningRequestIdRef.current) warningRequestIdRef.current += 1 }
  }, [open, form.roomId, warningStartDate, warningEndDate, t])

  const openForm = async () => {
    setOpen(true)
    try {
      const result = await api.operations.getOperationRooms()
      setRooms((result.rooms ?? []).filter((room) => room.status === 'ACTIVE'))
    } catch (reason) {
      showToast(getErrorMessage(reason), 'error')
    }
  }
  const create = async (event) => {
    event.preventDefault(); setBusy(true)
    try {
      const created = await api.operations.createMaintenanceRequest({
        ...form,
        description: form.description,
        ...(managers.includes(role) && form.blockStartDate ? { blockStartDate: form.blockStartDate } : {}),
        ...(managers.includes(role) && form.blockEndDate ? { blockEndDate: form.blockEndDate } : {}),
      })
      setOpen(false)
      setForm({ roomId: '', title: '', description: '', priority: 'NORMAL', blockStartDate: '', blockEndDate: '' })
      const warnings = created.warnings ?? []
      if (warnings.length) {
        const items = warnings
          .map((item) => `${item.warningType === 'ARRIVING' ? t('common.warningArrivingShort') : t('common.warningOccupiedShort')} (${item.bookingCode})`)
          .join(', ')
        showToast(t('maintenance.toastWarning', { items }), 'info')
      } else {
        showToast(t('maintenance.toastCreated'))
      }
      await loadRef.current?.()
    } catch (reason) {
      showToast(getErrorMessage(reason, t('maintenance.toastCreateError')), 'error')
    } finally {
      setBusy(false)
    }
  }
  const updateStatus = async (row, nextStatus) => {
    setUpdatingIds((current) => new Set(current).add(row.id))
    try {
      await api.operations.updateMaintenanceRequestStatus(row.id, { status: nextStatus })
      showToast(t('maintenance.toastUpdated'))
      await loadRef.current?.()
    } catch (reason) {
      showToast(getErrorMessage(reason), 'error')
    } finally {
      setUpdatingIds((current) => { const next = new Set(current); next.delete(row.id); return next })
    }
  }
  if (!roles.includes(role)) return <Navigate to="/forbidden" replace />
  return <div className="admin-page operations-maintenance">
    <div className="admin-page__header"><div><span className="eyebrow">{t('common.eyebrowOps')}</span><h1>{t('maintenance.title')}</h1><p>{t('maintenance.subtitle')}</p></div>{managers.includes(role) && <button className="button button--primary" type="button" onClick={openForm}>{t('maintenance.reportButton')}</button>}</div>
    <section className="operations-front-desk__filters">
      <label>{t('maintenance.filterStatus')}<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{t('common.all')}</option>{statuses.map((value) => <option key={value} value={value}>{t(`enums.maintenanceStatus.${value}`, { defaultValue: value })}</option>)}</select></label>
      <label>{t('maintenance.filterPriority')}<select value={priority} onChange={(e) => setPriority(e.target.value)}><option value="">{t('common.all')}</option>{priorities.map((value) => <option key={value} value={value}>{t(`enums.priority.${value}`, { defaultValue: value })}</option>)}</select></label>
    </section>
    {error && <ErrorState message={error} onRetry={load} />}{loading && <LoadingState label={t('maintenance.loading')} />}
    {!loading && !error && rows.length === 0 && <EmptyState title={t('maintenance.emptyTitle')} message={t('maintenance.emptyMessage')} />}
    {!loading && !error && rows.length > 0 && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{t('maintenance.colRoom')}</th><th>{t('maintenance.colIssue')}</th><th>{t('maintenance.colPriority')}</th><th>{t('maintenance.colStatus')}</th><th>{t('maintenance.colBlockRange')}</th><th>{t('maintenance.colAction')}</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.roomNumber} · {row.roomName}</td><td><strong>{row.title}</strong><small>{row.description}</small></td><td>{t(`enums.priority.${row.priority}`, { defaultValue: row.priority })}</td><td>{t(`enums.maintenanceStatus.${row.status}`, { defaultValue: row.status })}</td><td>{row.blockStartDate ? `${row.blockStartDate} → ${row.blockEndDate ?? t('maintenance.blockIndefinite')}` : t('maintenance.noBlock')}</td><td className="operations-front-desk__actions">{managers.includes(role) && row.status === 'OPEN' && <button disabled={updatingIds.has(row.id)} className="button button--small button--primary" onClick={() => updateStatus(row, 'IN_PROGRESS')}>{t('maintenance.startButton')}</button>}{managers.includes(role) && ['OPEN', 'IN_PROGRESS'].includes(row.status) && <><button disabled={updatingIds.has(row.id)} className="button button--small button--outline" onClick={() => updateStatus(row, 'RESOLVED')}>{t('maintenance.resolveButton')}</button><button disabled={updatingIds.has(row.id)} className="button button--small button--outline" onClick={() => updateStatus(row, 'CANCELLED')}>{t('maintenance.cancelButton')}</button></>}</td></tr>)}</tbody></table></div>}
    {open && <div className="operations-detail-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setOpen(false) }}><form ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="maintenance-title" onSubmit={create}><button className="operations-detail__close" type="button" onClick={() => setOpen(false)} aria-label={t('common.close')}>×</button><h2 id="maintenance-title">{t('maintenance.dialogTitle')}</h2><label>{t('maintenance.fieldRoom')}<select required value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}><option value="">{t('common.selectRoom')}</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.roomNumber} · {room.name}</option>)}</select></label><label>{t('maintenance.fieldTitle')}<input required minLength={2} maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label><label>{t('maintenance.fieldDescription')}<textarea maxLength={4000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><label>{t('maintenance.fieldPriority')}<select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{priorities.map((value) => <option key={value} value={value}>{t(`enums.priority.${value}`, { defaultValue: value })}</option>)}</select></label>{managers.includes(role) && <><label>{t('maintenance.fieldBlockStart')}<input type="date" min={todayISO()} value={form.blockStartDate} onChange={(e) => setForm({ ...form, blockStartDate: e.target.value })} /></label><label>{t('maintenance.fieldBlockEnd')}<input type="date" min={form.blockStartDate ? addDays(form.blockStartDate, 1) : todayISO()} value={form.blockEndDate} onChange={(e) => setForm({ ...form, blockEndDate: e.target.value })} /></label></>}{warningLoading && <p className="inline-notice" role="status">{t('common.checkingSchedule')}</p>}{warningError && <p className="inline-notice inline-notice--warning" role="alert">{warningError}</p>}{bookingWarnings.length > 0 && <div className="inline-notice inline-notice--warning" role="alert"><strong>{t('maintenance.warningTitle')}</strong><ul>{bookingWarnings.map((item) => <li key={item.bookingId}>{item.warningType === 'ARRIVING' ? t('common.warningArriving') : t('common.warningOccupied')} - {item.bookingCode} ({item.checkInDate} - {item.checkOutDate})</li>)}</ul></div>}<div className="operations-detail__actions"><button type="button" className="button button--outline" disabled={busy} onClick={() => setOpen(false)}>{t('common.cancel')}</button><button type="submit" className="button button--primary" disabled={busy}>{busy ? t('common.saving') : t('maintenance.submitButton')}</button></div></form></div>}
  </div>
}
