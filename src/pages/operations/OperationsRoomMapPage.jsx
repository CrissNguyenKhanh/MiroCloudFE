import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'

const housekeepingStatuses = ['CLEAN', 'DIRTY', 'CLEANING', 'INSPECTED']
const maintenanceStatuses = ['NONE', 'NEEDED', 'IN_PROGRESS']
const occupancyStatuses = ['VACANT', 'OCCUPIED', 'ARRIVING_TODAY']

function StatusBadge({ children, kind }) {
  return <span className={`room-map__badge room-map__badge--${kind}`}>{children}</span>
}

export default function OperationsRoomMapPage() {
  const { t } = useTranslation('operations')
  const { user } = useAuth()
  const { showToast } = useToast()
  const role = String(user?.role ?? '').toUpperCase()
  const canUpdateHousekeeping = ['HOUSEKEEPING', 'MANAGER', 'ADMIN'].includes(role)
  const canManageMaintenance = ['MANAGER', 'ADMIN'].includes(role)
  const [filters, setFilters] = useState({ floor: '', housekeepingStatus: '', maintenanceStatus: '', occupancyStatus: '' })
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatingRoom, setUpdatingRoom] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''))
      setData(await api.operations.getOperationRooms(params))
    } catch (reason) {
      setError(getErrorMessage(reason, t('roomMap.loadError')))
    } finally {
      setLoading(false)
    }
  }, [filters, t])
  useEffect(() => { load() }, [load])

  const updateStatus = async (room, payload) => {
    setUpdatingRoom(room.id)
    try {
      const status = await api.operations.updateRoomOperationStatus(room.id, payload)
      setData((current) => current && ({ ...current, rooms: current.rooms.map((item) => item.id === room.id ? { ...item, ...status } : item) }))
      showToast(t('roomMap.toastUpdated'))
    } catch (reason) {
      showToast(getErrorMessage(reason, t('roomMap.updateError')), 'error')
    } finally {
      setUpdatingRoom('')
    }
  }

  const groupedRooms = useMemo(() => (data?.floors ?? []).map((floor) => ({
    floor, rooms: (data?.rooms ?? []).filter((room) => room.floor === floor),
  })).filter((group) => group.rooms.length), [data])

  const occupancyLabel = (status) => t(`enums.occupancy.${status}`, { defaultValue: status })
  const housekeepingLabel = (status) => t(`enums.housekeeping.${status}`, { defaultValue: status })
  const maintenanceLabel = (status) => t(`enums.maintenance.${status}`, { defaultValue: status })

  if (loading && !data) return <div className="admin-page"><LoadingState label={t('roomMap.loading')} /></div>
  if (error && !data) return <div className="admin-page"><ErrorState message={error} onRetry={load} /></div>
  return <div className="admin-page room-map-page">
    <div className="admin-page__header"><div><span className="eyebrow">{t('common.eyebrowRooms')}</span><h1>{t('roomMap.title')}</h1><p>{t('roomMap.subtitle')}</p></div></div>
    {error && <ErrorState message={error} onRetry={load} />}
    <div className="metric-grid room-map__summary">
      <article><small>{t('roomMap.totalRooms')}</small><strong>{data?.summary?.totalRooms ?? 0}</strong></article>
      {Object.entries(data?.summary?.byOccupancy ?? {}).map(([status, count]) => <article key={status}><small>{occupancyLabel(status)}</small><strong>{count}</strong></article>)}
    </div>
    <section className="room-map__filters" aria-label={t('roomMap.filtersAria')}>
      <label>{t('roomMap.filterFloor')}<select aria-label={t('roomMap.filterFloorAria')} value={filters.floor} onChange={(event) => setFilters((current) => ({ ...current, floor: event.target.value }))}><option value="">{t('common.allFloors')}</option>{data?.floors?.map((floor) => <option key={floor} value={floor}>{t('common.floorLabel', { floor })}</option>)}</select></label>
      <label>{t('roomMap.filterHousekeeping')}<select aria-label={t('roomMap.filterHousekeepingAria')} value={filters.housekeepingStatus} onChange={(event) => setFilters((current) => ({ ...current, housekeepingStatus: event.target.value }))}><option value="">{t('common.allStatuses')}</option>{housekeepingStatuses.map((status) => <option key={status} value={status}>{housekeepingLabel(status)}</option>)}</select></label>
      <label>{t('roomMap.filterMaintenance')}<select aria-label={t('roomMap.filterMaintenanceAria')} value={filters.maintenanceStatus} onChange={(event) => setFilters((current) => ({ ...current, maintenanceStatus: event.target.value }))}><option value="">{t('common.allStatuses')}</option>{maintenanceStatuses.map((status) => <option key={status} value={status}>{maintenanceLabel(status)}</option>)}</select></label>
      <label>{t('roomMap.filterOccupancy')}<select aria-label={t('roomMap.filterOccupancyAria')} value={filters.occupancyStatus} onChange={(event) => setFilters((current) => ({ ...current, occupancyStatus: event.target.value }))}><option value="">{t('common.allStatuses')}</option>{occupancyStatuses.map((status) => <option key={status} value={status}>{occupancyLabel(status)}</option>)}</select></label>
    </section>
    {loading && <LoadingState label={t('roomMap.updatingFilters')} compact />}
    {!loading && data?.rooms?.length === 0 && <EmptyState title={t('roomMap.emptyTitle')} message={t('roomMap.emptyMessage')} />}
    {groupedRooms.map(({ floor, rooms }) => <section className="room-map__floor" key={floor} aria-labelledby={`floor-${floor}`}>
      <h2 id={`floor-${floor}`}>{t('common.floorLabel', { floor })}<span>{t('common.roomsCount', { count: rooms.length })}</span></h2>
      <div className="room-map__grid">{rooms.map((room) => <article className="room-map__card" key={room.id}>
        <div className="room-map__card-head"><strong>{room.roomNumber}</strong><StatusBadge kind={room.status === 'ACTIVE' ? 'active' : 'inactive'}>{room.status === 'ACTIVE' ? t('common.active') : t('common.inactive')}</StatusBadge></div>
        <h3>{room.name}</h3><p>{room.roomType} · {t('common.guestsCount', { count: room.capacity })}</p>
        <div className="room-map__badges"><StatusBadge kind="occupancy">{occupancyLabel(room.occupancyStatus)}</StatusBadge><StatusBadge kind="housekeeping">{housekeepingLabel(room.housekeepingStatus)}</StatusBadge><StatusBadge kind="maintenance">{maintenanceLabel(room.maintenanceStatus)}</StatusBadge></div>
        {role !== 'HOUSEKEEPING' && room.bookingCode && <small>{t('roomMap.bookingCodePrefix', { code: room.bookingCode })}</small>}
        {canUpdateHousekeeping && <div className="room-map__actions">
          <label>{t('roomMap.filterHousekeeping')}<select aria-label={t('roomMap.housekeepingAria', { room: room.roomNumber })} disabled={updatingRoom === room.id} value={room.housekeepingStatus} onChange={(event) => updateStatus(room, { housekeepingStatus: event.target.value })}>{housekeepingStatuses.map((status) => <option key={status} value={status}>{housekeepingLabel(status)}</option>)}</select></label>
          {canManageMaintenance && <label>{t('roomMap.filterMaintenance')}<select aria-label={t('roomMap.maintenanceAria', { room: room.roomNumber })} disabled={updatingRoom === room.id} value={room.maintenanceStatus} onChange={(event) => updateStatus(room, { maintenanceStatus: event.target.value })}>{maintenanceStatuses.map((status) => <option key={status} value={status}>{maintenanceLabel(status)}</option>)}</select></label>}
        </div>}
      </article>)}</div>
    </section>)}
  </div>
}
