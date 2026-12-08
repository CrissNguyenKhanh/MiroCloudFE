import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { addDays, todayISO } from '../../utils/date'

const roles = ['RECEPTIONIST', 'MANAGER', 'ADMIN']

export default function OperationsAnalyticsPage() {
  const { t } = useTranslation('operations')
  const role = String(useAuth().user?.role ?? '').toUpperCase()
  const [startDate, setStartDate] = useState(addDays(todayISO(), -29))
  const [endDate, setEndDate] = useState(addDays(todayISO(), 1))
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const requestIdRef = useRef(0)
  const currentIntervalRef = useRef('')
  currentIntervalRef.current = JSON.stringify({ startDate, endDate })
  const dialogRef = useDialogAccessibility({ open: Boolean(selected), onClose: () => setSelected(null) })

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const intervalKey = JSON.stringify({ startDate, endDate })
    setLoading(true); setError('')
    try {
      const result = await api.operations.getRoomUsageAnalytics({ startDate, endDate })
      if (requestId !== requestIdRef.current || intervalKey !== currentIntervalRef.current) return
      setData(result)
    } catch (reason) {
      if (requestId === requestIdRef.current && intervalKey === currentIntervalRef.current) {
        setError(getErrorMessage(reason, t('analytics.loadError')))
      }
    } finally {
      if (requestId === requestIdRef.current && intervalKey === currentIntervalRef.current) setLoading(false)
    }
  }, [endDate, startDate, t])
  useEffect(() => { load(); return () => { requestIdRef.current += 1 } }, [load])
  if (!roles.includes(role)) return <Navigate to="/forbidden" replace />

  return <div className="admin-page operations-analytics">
    <div className="admin-page__header"><div><span className="eyebrow">{t('common.eyebrowOps')}</span><h1>{t('analytics.title')}</h1><p>{t('analytics.subtitle')}</p></div></div>
    <section className="operations-front-desk__filters">
      <label>{t('analytics.fromDate')}<input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
      <label>{t('analytics.toDate')}<input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} /></label>
    </section>
    {error && <ErrorState message={error} onRetry={load} />}{loading && <LoadingState label={t('analytics.loading')} />}
    {!loading && !error && data && data.activeRooms === 0 && <EmptyState title={t('analytics.emptyTitle')} message={t('analytics.emptyMessage')} />}
    {!loading && !error && data && data.activeRooms > 0 && <>
      <div className="metric-grid">
        <article><small>{t('analytics.metricActiveRooms')}</small><strong>{data.activeRooms}</strong></article>
        <article><small>{t('analytics.metricOccupied')}</small><strong>{data.occupiedRooms}</strong></article>
        <article><small>{t('analytics.metricVacant')}</small><strong>{data.vacantRooms}</strong></article>
        <article><small>{t('analytics.metricMaintenance')}</small><strong>{data.maintenanceRooms}</strong></article>
        <article><small>{t('analytics.metricUsedNights')}</small><strong>{data.totalUsedNights}</strong></article>
        <article><small>{t('analytics.metricOccupancyRate')}</small><strong>{Number(data.occupancyRate).toFixed(2)}%</strong></article>
      </div>
      {[[t('analytics.byFloor'), data.byFloor ?? [], 'floor'], [t('analytics.byRoomType'), data.byRoomType ?? [], 'roomType']].map(([title, rows, key]) => <section className="admin-panel operations-section" key={key}>
        <h2>{title}</h2>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{key === 'floor' ? t('analytics.colFloor') : t('analytics.colRoomType')}</th><th>{t('analytics.colActiveRooms')}</th><th>{t('analytics.colUsedNights')}</th></tr></thead><tbody>{rows.map((row) => <tr key={row[key] ?? 'unassigned'}><td><button className="text-link" type="button" onClick={() => setSelected({ title, row, key })}>{row[key] ?? t('common.unassignedFloor')}</button></td><td>{row.activeRooms}</td><td>{row.usedNights}</td></tr>)}</tbody></table></div>
      </section>)}
    </>}
    {selected && <div className="operations-detail-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="analytics-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label={t('common.close')}>×</button><h2 id="analytics-detail-title">{selected.title}: {selected.row[selected.key] ?? t('common.unassignedFloor')}</h2><p>{t('analytics.detailActiveRooms', { count: selected.row.activeRooms })}</p><p>{t('analytics.detailUsedNights', { count: selected.row.usedNights })}</p></section></div>}
  </div>
}
