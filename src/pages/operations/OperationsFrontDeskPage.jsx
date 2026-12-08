import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { getLocaleTag } from '../../i18n/format'
import { formatDateVN, todayISO } from '../../utils/date'

const frontDeskRoles = ['RECEPTIONIST', 'MANAGER', 'ADMIN']

export default function OperationsFrontDeskPage() {
  const { t, i18n } = useTranslation('operations')
  const locale = getLocaleTag(i18n.resolvedLanguage)
  const { user } = useAuth()
  const role = String(user?.role ?? '').toUpperCase()
  const [tab, setTab] = useState('arrivals')
  const [date, setDate] = useState(todayISO)
  const [search, setSearch] = useState('')
  const [arrivalStatus, setArrivalStatus] = useState('ALL')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [rows, setRows] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [checkInCode, setCheckInCode] = useState('')
  const [checkInBusy, setCheckInBusy] = useState(false)
  const [checkOutTarget, setCheckOutTarget] = useState(null)
  const [checkOutBusy, setCheckOutBusy] = useState(false)
  const [checkoutNotice, setCheckoutNotice] = useState('')
  const [walkInOpen, setWalkInOpen] = useState(false)
  const [walkInRooms, setWalkInRooms] = useState([])
  const [walkInBusy, setWalkInBusy] = useState(false)
  const [walkInForm, setWalkInForm] = useState({ roomId: '', checkInDate: todayISO(), checkOutDate: '', guests: 1, notes: '', checkInNow: false })
  const walkInIdempotencyKeyRef = useRef(null)
  const { showToast } = useToast()
  const dialogRef = useDialogAccessibility({ open: Boolean(selected || checkOutTarget || walkInOpen), onClose: () => { setSelected(null); setCheckOutTarget(null); setWalkInOpen(false) }, closeDisabled: checkOutBusy || walkInBusy })
  const requestIdRef = useRef(0)
  const currentViewRef = useRef(null)
  const currentViewKeyRef = useRef('')
  const currentView = { tab, date, search, arrivalStatus, overdueOnly }
  const currentViewKey = JSON.stringify(currentView)
  currentViewRef.current = currentView
  currentViewKeyRef.current = currentViewKey

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    const queryKey = currentViewKeyRef.current
    const view = currentViewRef.current
    setLoading(true); setError('')
    try {
      const params = { date: view.date }
      if (view.search.trim()) params.search = view.search.trim()
      const result = view.tab === 'arrivals'
        ? await api.operations.getOperationsArrivals({ ...params, status: view.arrivalStatus })
        : await api.operations.getOperationsDepartures({ ...params, overdueOnly: view.overdueOnly })
      if (requestId !== requestIdRef.current || queryKey !== currentViewKeyRef.current) return
      setRows(result)
    } catch (reason) {
      if (requestId === requestIdRef.current && queryKey === currentViewKeyRef.current) {
        setError(getErrorMessage(reason, t('frontDesk.loadError')))
      }
    } finally {
      if (requestId === requestIdRef.current && queryKey === currentViewKeyRef.current) setLoading(false)
    }
  }, [t])
  useEffect(() => {
    load()
    return () => { requestIdRef.current += 1 }
  }, [arrivalStatus, date, load, overdueOnly, search, tab])

  const submitCheckIn = async (event, bookingCode = checkInCode) => {
    event?.preventDefault()
    const code = bookingCode.trim()
    if (!code) return
    setCheckInBusy(true)
    try {
      const qrCode = code.toUpperCase().startsWith('CLOUDSTAY:') ? code : undefined
      await api.operations.checkInStay(qrCode ? { qrCode } : { bookingCode: code })
      setCheckInCode('')
      showToast(t('frontDesk.toastCheckInSuccess'))
      await load()
    } catch (reason) {
      showToast(getErrorMessage(reason, t('frontDesk.toastCheckInError')), 'error')
    } finally {
      setCheckInBusy(false)
    }
  }

  const confirmCheckOut = async () => {
    if (!checkOutTarget) return
    setCheckOutBusy(true)
    try {
      const result = await api.operations.checkOutStay(checkOutTarget.stayId, {})
      setCheckoutNotice(t('frontDesk.checkoutNotice', { code: checkOutTarget.bookingCode, taskId: result.housekeepingTask?.id ?? '' }))
      showToast(t('frontDesk.toastCheckOutSuccess'))
      setCheckOutTarget(null)
      await load()
    } catch (reason) {
      showToast(getErrorMessage(reason, t('frontDesk.toastCheckOutError')), 'error')
    } finally {
      setCheckOutBusy(false)
    }
  }

  const openWalkIn = async () => {
    walkInIdempotencyKeyRef.current = null
    setWalkInOpen(true)
    try {
      const result = await api.operations.getOperationRooms()
      setWalkInRooms((result.rooms ?? []).filter((room) => room.status === 'ACTIVE'))
    } catch (reason) {
      showToast(getErrorMessage(reason, t('frontDesk.toastRoomsLoadError')), 'error')
    }
  }
  const submitWalkIn = async (event) => {
    event.preventDefault(); setWalkInBusy(true)
    try {
      walkInIdempotencyKeyRef.current ??= globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
      const result = await api.operations.createWalkInBooking({ ...walkInForm, guests: Number(walkInForm.guests) }, { idempotencyKey: walkInIdempotencyKeyRef.current })
      showToast(t('frontDesk.toastWalkInCreated', { code: result.booking?.bookingCode ?? result.booking?.booking_code ?? '' }))
      walkInIdempotencyKeyRef.current = null
      setWalkInOpen(false); setWalkInForm({ roomId: '', checkInDate: todayISO(), checkOutDate: '', guests: 1, notes: '', checkInNow: false })
      await load()
    } catch (reason) {
      showToast(getErrorMessage(reason, t('frontDesk.toastWalkInError')), 'error')
    } finally {
      setWalkInBusy(false)
    }
  }
  const updateWalkInForm = (change) => {
    walkInIdempotencyKeyRef.current = null
    setWalkInForm((current) => ({ ...current, ...change }))
  }

  if (!frontDeskRoles.includes(role)) return <Navigate to="/forbidden" replace />
  return <div className="admin-page operations-front-desk">
    <div className="admin-page__header"><div><span className="eyebrow">{t('common.eyebrowReception')}</span><h1>{t('frontDesk.title')}</h1><p>{t('frontDesk.subtitle')}</p></div><button type="button" className="button button--primary" onClick={openWalkIn}>{t('frontDesk.walkInButton')}</button></div>
    <div className="operations-front-desk__tabs" role="tablist" aria-label={t('frontDesk.tabsAria')}>
      <button type="button" role="tab" aria-selected={tab === 'arrivals'} onClick={() => setTab('arrivals')}>{t('frontDesk.tabArrivals')}</button>
      <button type="button" role="tab" aria-selected={tab === 'departures'} onClick={() => setTab('departures')}>{t('frontDesk.tabDepartures')}</button>
    </div>
    {tab === 'arrivals' && <form className="operations-check-in" onSubmit={submitCheckIn}>
      <label htmlFor="operations-check-in-code">{t('frontDesk.checkInLabel')}</label>
      <input id="operations-check-in-code" value={checkInCode} onChange={(event) => setCheckInCode(event.target.value)} placeholder={t('frontDesk.checkInPlaceholder')} />
      <button className="button button--primary" type="submit" disabled={checkInBusy || !checkInCode.trim()}>{checkInBusy ? t('frontDesk.checkInBusy') : t('frontDesk.checkInButton')}</button>
    </form>}
    {checkoutNotice && <p className="operations-checkout-notice" role="status">{checkoutNotice}</p>}
    <section className="operations-front-desk__filters" aria-label={t('frontDesk.filtersAria')}>
      <label>{t('frontDesk.filterDate')}<input aria-label={t('frontDesk.filterDateAria')} type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label>{t('frontDesk.filterSearch')}<input aria-label={t('frontDesk.filterSearchAria')} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('frontDesk.filterSearchPlaceholder')} /></label>
      {tab === 'arrivals' ? <label>{t('frontDesk.filterCheckInStatus')}<select aria-label={t('frontDesk.filterCheckInStatusAria')} value={arrivalStatus} onChange={(event) => setArrivalStatus(event.target.value)}><option value="ALL">{t('common.all')}</option><option value="PENDING_CHECKIN">{t('frontDesk.statusPendingCheckIn')}</option><option value="CHECKED_IN">{t('frontDesk.statusCheckedIn')}</option></select></label>
        : <label className="operations-front-desk__checkbox"><input type="checkbox" checked={overdueOnly} onChange={(event) => setOverdueOnly(event.target.checked)} /> {t('frontDesk.overdueOnly')}</label>}
    </section>
    {error && <ErrorState message={error} onRetry={load} />}
    {loading && <LoadingState label={t('frontDesk.loading')} />}
    {!loading && !error && rows.length === 0 && <EmptyState title={tab === 'arrivals' ? t('frontDesk.emptyArrivals') : t('frontDesk.emptyDepartures')} message={t('frontDesk.emptyMessage')} />}
    {!loading && !error && rows.length > 0 && <div className="admin-table-wrap"><table className="admin-table operations-front-desk__table"><thead><tr><th>{t('frontDesk.colBooking')}</th><th>{t('frontDesk.colRoom')}</th><th>{t('frontDesk.colFloor')}</th><th>{t('frontDesk.colCheckIn')}</th><th>{t('frontDesk.colCheckOut')}</th><th>{t('frontDesk.colGuests')}</th>{tab === 'arrivals' && <th>{t('frontDesk.colReadiness')}</th>}{tab === 'departures' && <th>{t('frontDesk.colStatus')}</th>}<th>{t('frontDesk.colDetail')}</th></tr></thead><tbody>
      {rows.map((row) => <tr key={tab === 'arrivals' ? row.bookingId : row.stayId}>
        <td><strong>{row.bookingCode}</strong></td><td>{row.roomNumber} · {row.roomName}</td><td>{row.floor ?? '—'}</td><td>{formatDateVN(row.checkInDate, {}, locale)}</td><td>{formatDateVN(row.checkOutDate, {}, locale)}</td><td>{row.guests}</td>
        {tab === 'arrivals' && <td><span className={`operations-ready operations-ready--${row.housekeepingStatus?.toLowerCase()}`}>{t(`enums.housekeeping.${row.housekeepingStatus}`, { defaultValue: row.housekeepingStatus })}</span><small className="operations-ready__maintenance">{t('frontDesk.maintenancePrefix', { status: t(`enums.maintenance.${row.maintenanceStatus}`, { defaultValue: row.maintenanceStatus }) })}</small></td>}
        {tab === 'departures' && <td>{row.isOverdue ? <span className="operations-overdue">{t('frontDesk.overdue')}</span> : t('frontDesk.dueToday')}</td>}
        <td className="operations-front-desk__actions">
          <button type="button" className="button button--small button--outline" onClick={() => setSelected({ ...row, detailType: tab })}>{t('frontDesk.viewDetail')}</button>
          {tab === 'arrivals' && !row.stayId && <button type="button" className="button button--small button--primary" disabled={checkInBusy || row.housekeepingStatus === 'DIRTY' || row.housekeepingStatus === 'CLEANING' || row.maintenanceStatus === 'IN_PROGRESS'} onClick={(event) => submitCheckIn(event, row.bookingCode)}>{t('frontDesk.checkInButton')}</button>}
          {tab === 'departures' && <button type="button" className="button button--small button--primary" onClick={() => setCheckOutTarget(row)}>{t('frontDesk.checkOutButton')}</button>}
        </td>
      </tr>)}
    </tbody></table></div>}
    {selected && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="front-desk-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelected(null)} aria-label={t('calendar.closeDetailAria')}>×</button><span className="eyebrow">{selected.detailType === 'arrivals' ? t('frontDesk.detailBookingEyebrow') : t('frontDesk.detailStayEyebrow')}</span><h2 id="front-desk-detail-title">{selected.bookingCode}</h2><dl><dt>{t('frontDesk.colRoom')}</dt><dd>{selected.roomNumber} · {selected.roomName} · {t('common.floorLabel', { floor: selected.floor ?? '—' })}</dd><dt>{t('frontDesk.colCheckIn')}</dt><dd>{formatDateVN(selected.checkInDate, {}, locale)}</dd><dt>{t('frontDesk.colCheckOut')}</dt><dd>{formatDateVN(selected.checkOutDate, {}, locale)}</dd><dt>{t('calendar.detailGuests')}</dt><dd>{selected.guests}</dd>{selected.detailType === 'arrivals' ? <><dt>{t('frontDesk.detailCheckInStatus')}</dt><dd>{selected.stayStatus === 'CHECKED_IN' ? t('frontDesk.statusCheckedIn') : t('frontDesk.statusPendingCheckIn')}</dd><dt>{t('frontDesk.detailHousekeeping')}</dt><dd>{t(`enums.housekeeping.${selected.housekeepingStatus}`, { defaultValue: selected.housekeepingStatus })}</dd><dt>{t('frontDesk.detailMaintenance')}</dt><dd>{t(`enums.maintenance.${selected.maintenanceStatus}`, { defaultValue: selected.maintenanceStatus })}</dd></> : <><dt>{t('frontDesk.detailCheckedInAt')}</dt><dd>{selected.checkedInAt ? new Date(selected.checkedInAt).toLocaleString(locale) : '—'}</dd><dt>{t('frontDesk.detailStatus')}</dt><dd>{selected.isOverdue ? t('frontDesk.overdue') : t('frontDesk.dueToday')}</dd></>}</dl></section></div>}
    {checkOutTarget && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !checkOutBusy) setCheckOutTarget(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="checkout-title"><button className="operations-detail__close" type="button" disabled={checkOutBusy} onClick={() => setCheckOutTarget(null)} aria-label={t('frontDesk.checkoutCloseAria')}>×</button><span className="eyebrow">{t('frontDesk.checkoutEyebrow')}</span><h2 id="checkout-title">{t('frontDesk.checkoutTitle', { code: checkOutTarget.bookingCode })}</h2><p>{t('frontDesk.checkoutRoom', { number: checkOutTarget.roomNumber, name: checkOutTarget.roomName })}</p><p>{t('frontDesk.checkoutPrice', { price: Number(checkOutTarget.totalPrice ?? 0).toLocaleString(locale) })}</p><p>{t('frontDesk.checkoutConfirmText')}</p><div className="operations-detail__actions"><button type="button" className="button button--outline" disabled={checkOutBusy} onClick={() => setCheckOutTarget(null)}>{t('common.cancel')}</button><button type="button" className="button button--primary" disabled={checkOutBusy} onClick={confirmCheckOut}>{checkOutBusy ? t('common.processing') : t('frontDesk.checkoutConfirmButton')}</button></div></section></div>}
    {walkInOpen && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !walkInBusy) setWalkInOpen(false) }}><form ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="walk-in-title" onSubmit={submitWalkIn}><button className="operations-detail__close" type="button" disabled={walkInBusy} onClick={() => setWalkInOpen(false)} aria-label={t('frontDesk.walkInCloseAria')}>×</button><h2 id="walk-in-title">{t('frontDesk.walkInTitle')}</h2><label>{t('frontDesk.walkInRoom')}<select required value={walkInForm.roomId} onChange={(e) => updateWalkInForm({ roomId: e.target.value })}><option value="">{t('common.selectRoom')}</option>{walkInRooms.map((room) => <option key={room.id} value={room.id}>{t('frontDesk.walkInRoomOption', { number: room.roomNumber, name: room.name, capacity: room.capacity })}</option>)}</select></label><label>{t('frontDesk.walkInCheckIn')}<input required type="date" min={todayISO()} value={walkInForm.checkInDate} onChange={(e) => updateWalkInForm({ checkInDate: e.target.value })} /></label><label>{t('frontDesk.walkInCheckOut')}<input required type="date" min={walkInForm.checkInDate} value={walkInForm.checkOutDate} onChange={(e) => updateWalkInForm({ checkOutDate: e.target.value })} /></label><label>{t('frontDesk.walkInGuests')}<input required type="number" min="1" max="20" value={walkInForm.guests} onChange={(e) => updateWalkInForm({ guests: e.target.value })} /></label><label>{t('frontDesk.walkInNotes')}<textarea maxLength="2000" value={walkInForm.notes} onChange={(e) => updateWalkInForm({ notes: e.target.value })} /></label><label className="operations-front-desk__checkbox"><input type="checkbox" checked={walkInForm.checkInNow} onChange={(e) => updateWalkInForm({ checkInNow: e.target.checked })} /> {t('frontDesk.walkInCheckInNow')}</label><div className="operations-detail__actions"><button type="button" className="button button--outline" disabled={walkInBusy} onClick={() => setWalkInOpen(false)}>{t('common.cancel')}</button><button type="submit" className="button button--primary" disabled={walkInBusy}>{walkInBusy ? t('frontDesk.walkInCreating') : t('frontDesk.walkInSubmit')}</button></div></form></div>}
  </div>
}
