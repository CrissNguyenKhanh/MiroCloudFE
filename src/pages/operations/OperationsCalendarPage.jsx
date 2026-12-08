import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { getLocaleTag } from '../../i18n/format'
import { addDays, formatDateVN, todayISO } from '../../utils/date'

const frontDeskRoles = ['RECEPTIONIST', 'MANAGER', 'ADMIN']

export default function OperationsCalendarPage() {
  const { t, i18n } = useTranslation('operations')
  const locale = getLocaleTag(i18n.resolvedLanguage)
  const { user } = useAuth()
  const role = String(user?.role ?? '').toUpperCase()
  const [startDate, setStartDate] = useState(todayISO)
  const [floor, setFloor] = useState('')
  const [roomType, setRoomType] = useState('')
  const [loadedState, setLoadedState] = useState(null)
  const [floors, setFloors] = useState([])
  const [roomTypes, setRoomTypes] = useState([])
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const latestRequestRef = useRef(0)
  const endDate = addDays(startDate, 7)
  const currentQueryKey = JSON.stringify({ startDate, endDate, floor, roomType })
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(startDate, index)), [startDate])
  const dialogRef = useDialogAccessibility({ open: Boolean(selectedBooking), onClose: () => setSelectedBooking(null) })

  const load = useCallback(async () => {
    const requestId = ++latestRequestRef.current
    setLoading(true); setError('')
    try {
      const params = { startDate, endDate }
      if (floor) params.floor = floor
      if (roomType) params.roomType = roomType
      const result = await api.operations.getOperationsCalendar(params)
      if (requestId !== latestRequestRef.current) return
      setLoadedState({ key: currentQueryKey, data: result })
      setFloors(result.floors ?? [])
      setRoomTypes(result.roomTypes ?? [])
    } catch (reason) {
      if (requestId === latestRequestRef.current) setError(getErrorMessage(reason, t('calendar.loadError')))
    } finally {
      if (requestId === latestRequestRef.current) setLoading(false)
    }
  }, [currentQueryKey, endDate, floor, roomType, startDate, t])
  useEffect(() => { load() }, [load])

  if (!frontDeskRoles.includes(role)) return <Navigate to="/forbidden" replace />
  const activeData = loadedState?.key === currentQueryKey ? loadedState.data : null
  const stayLabel = (status) => t(`enums.stay.${status}`, { defaultValue: status })

  return <div className="admin-page operations-calendar">
    <div className="admin-page__header"><div><span className="eyebrow">{t('common.eyebrowReception')}</span><h1>{t('calendar.title')}</h1><p>{t('calendar.subtitle')}</p></div></div>
    <div className="operations-calendar__toolbar">
      <div className="operations-calendar__week-nav">
        <button type="button" className="button button--outline" onClick={() => setStartDate((date) => addDays(date, -7))}>{t('calendar.prevWeek')}</button>
        <button type="button" className="button button--outline" onClick={() => setStartDate(todayISO())}>{t('calendar.today')}</button>
        <button type="button" className="button button--outline" onClick={() => setStartDate((date) => addDays(date, 7))}>{t('calendar.nextWeek')}</button>
      </div>
      <label>{t('calendar.filterFloor')}<select aria-label={t('calendar.filterFloorAria')} value={floor} onChange={(event) => setFloor(event.target.value)}><option value="">{t('common.allFloors')}</option>{floors.map((value) => <option key={value} value={value}>{t('common.floorLabel', { floor: value })}</option>)}</select></label>
      <label>{t('calendar.filterRoomType')}<select aria-label={t('calendar.filterRoomTypeAria')} value={roomType} onChange={(event) => setRoomType(event.target.value)}><option value="">{t('common.allRoomTypes')}</option>{roomTypes.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      <span className="operations-calendar__range">{formatDateVN(startDate, {}, locale)} – {formatDateVN(addDays(endDate, -1), {}, locale)}</span>
    </div>
    {loading && !activeData && <LoadingState label={t('calendar.loading')} />}
    {error && !activeData && <ErrorState message={error} onRetry={load} />}
    {error && activeData && <ErrorState message={error} onRetry={load} />}
    {!loading && !error && activeData && activeData.rooms.length === 0 && <EmptyState title={t('calendar.emptyTitle')} message={t('calendar.emptyMessage')} />}
    {activeData?.rooms?.length > 0 && <div className="operations-calendar__scroll"><table className="operations-calendar__table">
      <thead><tr><th scope="col">{t('calendar.colRoom')}</th>{days.map((day) => <th scope="col" key={day}><span>{formatDateVN(day, { weekday: 'short' }, locale)}</span><strong>{formatDateVN(day, { day: '2-digit', month: '2-digit' }, locale)}</strong></th>)}</tr></thead>
      <tbody>{activeData.rooms.map((room) => <tr key={room.id}><th scope="row"><strong>{room.roomNumber}</strong><span>{room.name}</span></th>{days.map((day) => {
        const bookings = (room.bookings ?? []).filter((booking) => booking.checkInDate <= day && booking.checkOutDate > day)
        return <td key={day}>{bookings.map((booking) => <button key={booking.bookingId} className={`operations-calendar__booking operations-calendar__booking--${booking.stayStatus.toLowerCase()}`} onClick={() => setSelectedBooking({ ...booking, roomNumber: room.roomNumber, roomName: room.name })} aria-label={t('calendar.bookingAria', { code: booking.bookingCode, room: room.roomNumber, status: stayLabel(booking.stayStatus) })}><strong>{booking.bookingCode}</strong><span>{stayLabel(booking.stayStatus)}</span></button>)}</td>
      })}</tr>)}</tbody>
    </table></div>}
    {selectedBooking && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedBooking(null) }}><section ref={dialogRef} tabIndex={-1} className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="calendar-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelectedBooking(null)} aria-label={t('calendar.closeDetailAria')}>×</button><span className="eyebrow">{t('calendar.detailEyebrow')}</span><h2 id="calendar-detail-title">{selectedBooking.bookingCode}</h2><dl><dt>{t('calendar.detailRoom')}</dt><dd>{selectedBooking.roomNumber} · {selectedBooking.roomName}</dd><dt>{t('calendar.detailCheckIn')}</dt><dd>{formatDateVN(selectedBooking.checkInDate, {}, locale)}</dd><dt>{t('calendar.detailCheckOut')}</dt><dd>{formatDateVN(selectedBooking.checkOutDate, {}, locale)}</dd><dt>{t('calendar.detailGuests')}</dt><dd>{selectedBooking.guests}</dd><dt>{t('calendar.detailStayStatus')}</dt><dd>{stayLabel(selectedBooking.stayStatus)}</dd></dl></section></div>}
  </div>
}
