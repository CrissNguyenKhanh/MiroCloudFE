import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'

const roles = ['RECEPTIONIST', 'HOUSEKEEPING', 'MANAGER', 'ADMIN']
const statuses = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']
const categories = ['AMENITIES', 'CLEANING', 'MAINTENANCE', 'LATE_CHECKOUT', 'OTHER']

export default function OperationsStayRequestsPage() {
  const { t } = useTranslation('operations')
  const role = String(useAuth().user?.role ?? '').toUpperCase()
  const { showToast } = useToast()
  const [rows, setRows] = useState([])
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [updatingIds, setUpdatingIds] = useState(() => new Set())
  const requestIdRef = useRef(0)
  const currentFilterRef = useRef('')
  const loadRef = useRef(null)
  currentFilterRef.current = JSON.stringify({ status, category })
  const dialogRef = useDialogAccessibility({ open: Boolean(selected), onClose: () => setSelected(null) })

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const filterKey = JSON.stringify({ status, category })
    setLoading(true); setError('')
    try {
      const result = await api.operations.getStayRequests({ ...(status ? { status } : {}), ...(category ? { category } : {}) })
      if (requestId !== requestIdRef.current || filterKey !== currentFilterRef.current) return
      setRows(result)
    } catch (reason) {
      if (requestId === requestIdRef.current && filterKey === currentFilterRef.current) {
        setError(getErrorMessage(reason, t('stayRequests.loadError')))
      }
    } finally {
      if (requestId === requestIdRef.current && filterKey === currentFilterRef.current) setLoading(false)
    }
  }, [category, status, t])
  loadRef.current = load
  useEffect(() => { load(); return () => { requestIdRef.current += 1 } }, [load])

  const updateStatus = async (row, next) => {
    setUpdatingIds((current) => new Set(current).add(row.id))
    try {
      await api.operations.updateStayRequestStatus(row.id, { status: next })
      showToast(t('stayRequests.toastUpdated'))
      await loadRef.current?.()
    } catch (reason) {
      showToast(getErrorMessage(reason), 'error')
    } finally {
      setUpdatingIds((current) => { const updated = new Set(current); updated.delete(row.id); return updated })
    }
  }
  if (!roles.includes(role)) return <Navigate to="/forbidden" replace />

  const statusLabel = (value) => t(`enums.taskStatus.${value}`, { defaultValue: value })
  const categoryLabel = (value) => t(`enums.requestCategory.${value}`, { defaultValue: value })

  return <div className="admin-page operations-stay-requests">
    <div className="admin-page__header"><div><span className="eyebrow">{t('common.eyebrowOps')}</span><h1>{t('stayRequests.title')}</h1><p>{t('stayRequests.subtitle')}</p></div></div>
    <section className="operations-front-desk__filters">
      <label>{t('stayRequests.filterStatus')}<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{t('common.all')}</option>{statuses.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}</select></label>
      <label>{t('stayRequests.filterCategory')}<select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">{t('common.all')}</option>{categories.map((value) => <option key={value} value={value}>{categoryLabel(value)}</option>)}</select></label>
    </section>
    {error && <ErrorState message={error} onRetry={load} />}{loading && <LoadingState label={t('stayRequests.loading')} />}{!loading && !error && !rows.length && <EmptyState title={t('stayRequests.emptyTitle')} message={t('stayRequests.emptyMessage')} />}
    {!loading && !error && rows.length > 0 && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{t('stayRequests.colRoom')}</th><th>{t('stayRequests.colBooking')}</th><th>{t('stayRequests.colCategory')}</th><th>{t('stayRequests.colRequest')}</th><th>{t('stayRequests.colStatus')}</th><th>{t('stayRequests.colAction')}</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.roomNumber} · {row.roomName}</td><td>{row.bookingCode}</td><td>{categoryLabel(row.category)}</td><td><button className="text-link" type="button" onClick={() => setSelected(row)}>{row.title}</button></td><td>{statusLabel(row.status)}</td><td className="operations-front-desk__actions">{row.status === 'PENDING' && <button className="button button--small button--primary" disabled={updatingIds.has(row.id)} onClick={() => updateStatus(row, 'IN_PROGRESS')}>{t('stayRequests.acceptButton')}</button>}{row.status === 'IN_PROGRESS' && <button className="button button--small button--primary" disabled={updatingIds.has(row.id)} onClick={() => updateStatus(row, 'COMPLETED')}>{t('stayRequests.completeButton')}</button>}{['PENDING', 'IN_PROGRESS'].includes(row.status) && <button className="button button--small button--outline" disabled={updatingIds.has(row.id)} onClick={() => updateStatus(row, 'CANCELLED')}>{t('stayRequests.cancelButton')}</button>}</td></tr>)}</tbody></table></div>}
    {selected && <div className="operations-detail-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="request-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label={t('common.close')}>×</button><h2 id="request-detail-title">{selected.title}</h2><p>{selected.bookingCode} · {selected.roomNumber} · {categoryLabel(selected.category)}</p><p>{selected.notes || t('common.noNotes')}</p><p>{t('stayRequests.statusPrefix', { status: statusLabel(selected.status) })}</p></section></div>}
  </div>
}
