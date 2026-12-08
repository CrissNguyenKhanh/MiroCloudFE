import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { getLocaleTag } from '../../i18n/format'

const roles = ['MANAGER', 'ADMIN']
const PAGE_SIZE = 20

export default function OperationsLogsPage() {
  const { t, i18n } = useTranslation('operations')
  const locale = getLocaleTag(i18n.resolvedLanguage)
  const { user: currentUser } = useAuth()
  const role = String(currentUser?.role ?? '').toUpperCase()
  const canListUsers = role === 'ADMIN'
  const [filters, setFilters] = useState({ action: '', entityType: '', startDate: '', endDate: '' })
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [meta, setMeta] = useState(null)
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const requestIdRef = useRef(0)
  const currentViewRef = useRef('')
  const loadRef = useRef(null)
  currentViewRef.current = JSON.stringify({ filters, page })
  const dialogRef = useDialogAccessibility({ open: Boolean(selected), onClose: () => setSelected(null) })

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const viewKey = JSON.stringify({ filters, page })
    setLoading(true); setError('')
    try {
      const [result, usersResult] = await Promise.all([
        api.operations.getOperationLogs({ ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)), page, limit: PAGE_SIZE }),
        canListUsers ? api.identity?.adminListUsers?.().catch(() => null) : null,
      ])
      if (requestId !== requestIdRef.current || viewKey !== currentViewRef.current) return
      setRows(result.data ?? []); setMeta(result.meta ?? null)
      if (usersResult?.data) setUsers(usersResult.data)
    } catch (reason) {
      if (requestId === requestIdRef.current && viewKey === currentViewRef.current) {
        setError(getErrorMessage(reason, t('logs.loadError')))
      }
    } finally {
      if (requestId === requestIdRef.current && viewKey === currentViewRef.current) setLoading(false)
    }
  }, [canListUsers, filters, page, t])
  loadRef.current = load
  useEffect(() => { load(); return () => { requestIdRef.current += 1 } }, [load])

  const userMap = useMemo(() => {
    const map = new Map()
    for (const u of users) map.set(u.id, u.fullName || u.email)
    if (currentUser?.id && !map.has(currentUser.id)) map.set(currentUser.id, currentUser.fullName || currentUser.email)
    return map
  }, [currentUser, users])

  const roleLabel = (actorRole) => t(`enums.roles.${actorRole}`, { defaultValue: actorRole })
  const actionLabel = (action) => t(`enums.actions.${action}`, { defaultValue: action })
  const entityLabel = (entityType) => t(`enums.entities.${entityType}`, { defaultValue: entityType })

  const formatActor = (row) => userMap.get(row.actorId) || `${roleLabel(row.actorRole)} #${String(row.actorId).slice(0, 8)}`
  const formatTarget = (row) => {
    const entity = entityLabel(row.entityType)
    if (row.roomNumber) return t('logs.targetWithRoom', { entity, room: row.roomNumber })
    return `${entity} #${String(row.entityId).slice(0, 8)}`
  }
  const updateFilter = (key, value) => { setPage(1); setFilters((current) => ({ ...current, [key]: value })) }
  if (!roles.includes(role)) return <Navigate to="/forbidden" replace />
  const totalPages = Math.max(1, Math.ceil((meta?.total ?? 0) / PAGE_SIZE))

  return <div className="admin-page operations-logs">
    <div className="admin-page__header"><div><span className="eyebrow">{t('common.eyebrowOps')}</span><h1>{t('logs.title')}</h1><p>{t('logs.subtitle')}</p></div></div>
    <section className="operations-front-desk__filters">
      <label>{t('logs.filterAction')}<input value={filters.action} onChange={(e) => updateFilter('action', e.target.value)} placeholder={t('logs.filterActionPlaceholder')} /></label>
      <label>{t('logs.filterEntityType')}<input value={filters.entityType} onChange={(e) => updateFilter('entityType', e.target.value)} placeholder={t('logs.filterEntityTypePlaceholder')} /></label>
      <label>{t('logs.filterFromDate')}<input type="date" value={filters.startDate} onChange={(e) => updateFilter('startDate', e.target.value)} /></label>
      <label>{t('logs.filterToDate')}<input type="date" value={filters.endDate} min={filters.startDate || undefined} onChange={(e) => updateFilter('endDate', e.target.value)} /></label>
    </section>
    {error && <ErrorState message={error} onRetry={load} />}{loading && <LoadingState label={t('logs.loading')} />}{!loading && !error && !rows.length && <EmptyState title={t('logs.emptyTitle')} message={t('logs.emptyMessage')} />}
    {!loading && !error && rows.length > 0 && <><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{t('logs.colTime')}</th><th>{t('logs.colActor')}</th><th>{t('logs.colRole')}</th><th>{t('logs.colAction')}</th><th>{t('logs.colTarget')}</th><th>{t('logs.colSummary')}</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{new Date(row.createdAt).toLocaleString(locale)}</td><td>{formatActor(row)}</td><td>{roleLabel(row.actorRole)}</td><td>{actionLabel(row.action)}</td><td>{formatTarget(row)}</td><td><button className="text-link" type="button" onClick={() => setSelected(row)}>{row.summary}</button></td></tr>)}</tbody></table></div><nav className="pagination" aria-label={t('logs.paginationAria')}><button className="button button--outline" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>{t('common.prevPage')}</button><span>{t('common.pageOf', { page, totalPages })}</span><button className="button button--outline" type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>{t('common.nextPage')}</button></nav></>}
    {selected && <div className="operations-detail-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="log-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label={t('common.close')}>×</button><h2 id="log-detail-title">{actionLabel(selected.action)}</h2><p>{selected.summary}</p><dl><dt>{t('logs.detailActor')}</dt><dd>{formatActor(selected)} · {roleLabel(selected.actorRole)}</dd><dt>{t('logs.detailTarget')}</dt><dd>{formatTarget(selected)} (ID: {selected.entityId})</dd><dt>{t('logs.detailRoom')}</dt><dd>{selected.roomNumber ? t('logs.detailRoomValue', { number: selected.roomNumber, name: selected.roomName ?? '' }) : '—'}</dd><dt>{t('logs.detailTime')}</dt><dd>{new Date(selected.createdAt).toLocaleString(locale)}</dd></dl><pre>{JSON.stringify(selected.metadata, null, 2)}</pre></section></div>}
  </div>
}
