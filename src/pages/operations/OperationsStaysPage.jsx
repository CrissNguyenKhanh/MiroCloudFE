import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { getLocaleTag } from '../../i18n/format'
import { formatDateVN } from '../../utils/date'

const receptionRoles = ['RECEPTIONIST', 'MANAGER', 'ADMIN']

export default function OperationsStaysPage() {
  const { t, i18n } = useTranslation('operations')
  const locale = getLocaleTag(i18n.resolvedLanguage)
  const { user } = useAuth()
  const role = String(user?.role ?? '').toUpperCase()
  const { showToast } = useToast()
  const [status, setStatus] = useState('CHECKED_IN')
  const [floor, setFloor] = useState('')
  const [search, setSearch] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [checkoutTarget, setCheckoutTarget] = useState(null)
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [transferTarget, setTransferTarget] = useState(null)
  const [transferRooms, setTransferRooms] = useState([])
  const [targetRoomId, setTargetRoomId] = useState('')
  const [transferReason, setTransferReason] = useState('')
  const [transferBusy, setTransferBusy] = useState(false)
  const dialogRef = useDialogAccessibility({
    open: Boolean(selected || checkoutTarget || transferTarget),
    onClose: () => { setSelected(null); setCheckoutTarget(null); setTransferTarget(null) },
    closeDisabled: checkoutBusy || transferBusy,
  })
  const requestIdRef = useRef(0)
  const currentFiltersRef = useRef(null)
  const currentFiltersKeyRef = useRef('')
  const currentFilters = { status, floor, search }
  const currentFiltersKey = JSON.stringify(currentFilters)
  currentFiltersRef.current = currentFilters
  currentFiltersKeyRef.current = currentFiltersKey

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const queryKey = currentFiltersKeyRef.current
    const filters = currentFiltersRef.current
    setLoading(true); setError('')
    try {
      const params = { status: filters.status }
      if (filters.floor) params.floor = filters.floor
      if (filters.search.trim()) params.search = filters.search.trim()
      const result = await api.operations.getOperationsStays(params)
      if (requestId !== requestIdRef.current || queryKey !== currentFiltersKeyRef.current) return
      setRows(result)
    } catch (reason) {
      if (requestId === requestIdRef.current && queryKey === currentFiltersKeyRef.current) {
        setError(getErrorMessage(reason, t('stays.loadError')))
      }
    } finally {
      if (requestId === requestIdRef.current && queryKey === currentFiltersKeyRef.current) setLoading(false)
    }
  }, [t])
  useEffect(() => {
    load()
    return () => { requestIdRef.current += 1 }
  }, [floor, load, search, status])

  const checkOut = async (stay) => {
    setCheckoutBusy(true)
    try {
      const result = await api.operations.checkOutStay(stay.stayId, {})
      showToast(t('stays.toastCheckOutSuccess', { taskId: result.housekeepingTask?.id ?? '' }))
      setSelected(null); setCheckoutTarget(null)
      await load()
    } catch (reason) {
      showToast(getErrorMessage(reason, t('stays.toastCheckOutError')), 'error')
    } finally {
      setCheckoutBusy(false)
    }
  }

  const openTransfer = async (stay) => {
    setTransferTarget(stay); setTargetRoomId(''); setTransferReason('')
    try {
      const result = await api.operations.getOperationRooms()
      setTransferRooms((result.rooms ?? []).filter((room) => room.id !== stay.roomId && room.status === 'ACTIVE' && room.capacity >= stay.guests && room.maintenanceStatus !== 'IN_PROGRESS' && ['CLEAN', 'INSPECTED'].includes(room.housekeepingStatus)))
    } catch (reason) {
      showToast(getErrorMessage(reason, t('frontDesk.toastRoomsLoadError')), 'error')
    }
  }
  const transfer = async (event) => {
    event.preventDefault(); if (!transferTarget) return
    setTransferBusy(true)
    try {
      const result = await api.operations.transferStayRoom(transferTarget.stayId, { targetRoomId, reason: transferReason })
      showToast(t('stays.toastTransferSuccess', { roomId: result.oldRoomId ?? '' }))
      setTransferTarget(null); await load()
    } catch (reason) {
      showToast(getErrorMessage(reason, t('stays.toastTransferError')), 'error')
    } finally {
      setTransferBusy(false)
    }
  }

  if (!receptionRoles.includes(role)) return <Navigate to="/forbidden" replace />
  const stayStatusLabel = (value) => t(`enums.stay.${value}`, { defaultValue: value })

  return <div className="admin-page operations-stays">
    <div className="admin-page__header"><div><span className="eyebrow">{t('common.eyebrowReception')}</span><h1>{t('stays.title')}</h1><p>{t('stays.subtitle')}</p></div></div>
    <section className="operations-front-desk__filters" aria-label={t('stays.filtersAria')}>
      <label>{t('stays.filterStatus')}<select aria-label={t('stays.filterStatusAria')} value={status} onChange={(event) => setStatus(event.target.value)}><option value="CHECKED_IN">{t('enums.stay.CHECKED_IN')}</option><option value="CHECKED_OUT">{t('enums.stay.CHECKED_OUT')}</option><option value="ALL">{t('common.all')}</option></select></label>
      <label>{t('stays.filterFloor')}<input aria-label={t('stays.filterFloorAria')} type="number" value={floor} onChange={(event) => setFloor(event.target.value)} placeholder={t('common.all')} /></label>
      <label>{t('stays.filterSearch')}<input aria-label={t('stays.filterSearchAria')} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('stays.filterSearchPlaceholder')} /></label>
    </section>
    {error && <ErrorState message={error} onRetry={load} />}
    {loading && <LoadingState label={t('stays.loading')} />}
    {!loading && !error && rows.length === 0 && <EmptyState title={t('stays.emptyTitle')} message={t('stays.emptyMessage')} />}
    {!loading && !error && rows.length > 0 && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>{t('stays.colBooking')}</th><th>{t('stays.colRoom')}</th><th>{t('stays.colFloor')}</th><th>{t('stays.colCheckIn')}</th><th>{t('stays.colCheckOut')}</th><th>{t('stays.colGuests')}</th><th>{t('stays.colStatus')}</th><th>{t('stays.colAction')}</th></tr></thead><tbody>
      {rows.map((stay) => <tr key={stay.stayId}><td><strong>{stay.bookingCode}</strong></td><td>{stay.roomNumber} · {stay.roomName}</td><td>{stay.floor ?? '—'}</td><td>{formatDateVN(stay.checkInDate, {}, locale)}</td><td>{formatDateVN(stay.checkOutDate, {}, locale)}</td><td>{stay.guests}</td><td>{stayStatusLabel(stay.status)}</td><td className="operations-front-desk__actions"><button className="button button--small button--outline" type="button" onClick={() => setSelected(stay)}>{t('stays.detailButton')}</button>{stay.status === 'CHECKED_IN' && <><button className="button button--small button--outline" type="button" onClick={() => openTransfer(stay)}>{t('stays.transferButton')}</button><button className="button button--small button--primary" type="button" onClick={() => setCheckoutTarget(stay)}>{t('stays.checkOutButton')}</button></>}</td></tr>)}
    </tbody></table></div>}
    {selected && <div className="operations-detail-backdrop"><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="stay-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label={t('stays.closeDetailAria')}>×</button><span className="eyebrow">{t('stays.detailEyebrow')}</span><h2 id="stay-detail-title">{selected.bookingCode}</h2><dl><dt>{t('stays.colRoom')}</dt><dd>{selected.roomNumber} · {selected.roomName} · {t('common.floorShort', { floor: selected.floor ?? '—' })}</dd><dt>{t('stays.colStatus')}</dt><dd>{stayStatusLabel(selected.status)}</dd><dt>{t('stays.detailCheckInDate')}</dt><dd>{formatDateVN(selected.checkInDate, {}, locale)}</dd><dt>{t('stays.detailCheckOutDate')}</dt><dd>{formatDateVN(selected.checkOutDate, {}, locale)}</dd><dt>{t('calendar.detailGuests')}</dt><dd>{selected.guests}</dd><dt>{t('stays.detailCheckedInAt')}</dt><dd>{selected.checkedInAt ? new Date(selected.checkedInAt).toLocaleString(locale) : '—'}</dd><dt>{t('stays.detailCheckedOutAt')}</dt><dd>{selected.checkedOutAt ? new Date(selected.checkedOutAt).toLocaleString(locale) : '—'}</dd></dl>{selected.status === 'CHECKED_IN' && <button className="button button--primary" type="button" onClick={() => { setCheckoutTarget(selected); setSelected(null) }}>{t('stays.checkOutButton')}</button>}</section></div>}
    {checkoutTarget && <div className="operations-detail-backdrop"><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="stay-checkout-title"><button className="operations-detail__close" type="button" disabled={checkoutBusy} onClick={() => setCheckoutTarget(null)} aria-label={t('frontDesk.checkoutCloseAria')}>×</button><span className="eyebrow">{t('frontDesk.checkoutEyebrow')}</span><h2 id="stay-checkout-title">{t('frontDesk.checkoutTitle', { code: checkoutTarget.bookingCode })}</h2><p>{t('frontDesk.checkoutRoom', { number: checkoutTarget.roomNumber, name: checkoutTarget.roomName })}</p><p>{t('frontDesk.checkoutPrice', { price: Number(checkoutTarget.totalPrice ?? 0).toLocaleString(locale) })}</p><p>{t('stays.checkoutConfirmText')}</p><div className="operations-detail__actions"><button className="button button--outline" type="button" disabled={checkoutBusy} onClick={() => setCheckoutTarget(null)}>{t('common.cancel')}</button><button className="button button--primary" type="button" disabled={checkoutBusy} onClick={() => checkOut(checkoutTarget)}>{checkoutBusy ? t('common.processing') : t('frontDesk.checkoutConfirmButton')}</button></div></section></div>}
    {transferTarget && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !transferBusy) setTransferTarget(null) }}><form ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="stay-transfer-title" onSubmit={transfer}><button className="operations-detail__close" type="button" disabled={transferBusy} onClick={() => setTransferTarget(null)} aria-label={t('stays.transferCloseAria')}>×</button><h2 id="stay-transfer-title">{t('stays.transferTitle', { code: transferTarget.bookingCode })}</h2><p>{t('stays.transferCurrentRoom', { number: transferTarget.roomNumber, name: transferTarget.roomName })}</p><label>{t('stays.transferTargetRoom')}<select required value={targetRoomId} onChange={(event) => setTargetRoomId(event.target.value)}><option value="">{t('common.selectReadyRoom')}</option>{transferRooms.map((room) => <option key={room.id} value={room.id}>{room.roomNumber} · {room.name}</option>)}</select></label><label>{t('stays.transferReason')}<textarea required maxLength="2000" value={transferReason} onChange={(event) => setTransferReason(event.target.value)} /></label><div className="operations-detail__actions"><button className="button button--outline" type="button" disabled={transferBusy} onClick={() => setTransferTarget(null)}>{t('common.cancel')}</button><button className="button button--primary" type="submit" disabled={transferBusy}>{transferBusy ? t('stays.transferSubmitting') : t('stays.transferConfirm')}</button></div></form></div>}
  </div>
}
