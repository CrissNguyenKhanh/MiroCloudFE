import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'

const housekeepingStatuses = ['CLEAN', 'DIRTY', 'CLEANING', 'INSPECTED']
const maintenanceStatuses = ['NONE', 'NEEDED', 'IN_PROGRESS']
const occupancyLabels = { VACANT: 'Trống', OCCUPIED: 'Đang có khách', ARRIVING_TODAY: 'Sắp đến' }

function StatusBadge({ children, kind }) {
  return <span className={`room-map__badge room-map__badge--${kind}`}>{children}</span>
}

export default function OperationsRoomMapPage() {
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
    } catch (reason) { setError(getErrorMessage(reason, 'Không thể tải sơ đồ phòng.')) }
    finally { setLoading(false) }
  }, [filters])
  useEffect(() => { load() }, [load])

  const updateStatus = async (room, payload) => {
    setUpdatingRoom(room.id)
    try {
      const status = await api.operations.updateRoomOperationStatus(room.id, payload)
      setData((current) => current && ({ ...current, rooms: current.rooms.map((item) => item.id === room.id ? { ...item, ...status } : item) }))
      showToast('Đã cập nhật tình trạng phòng.')
    } catch (reason) { showToast(getErrorMessage(reason, 'Không thể cập nhật tình trạng phòng.'), 'error') }
    finally { setUpdatingRoom('') }
  }

  const groupedRooms = useMemo(() => (data?.floors ?? []).map((floor) => ({
    floor, rooms: (data?.rooms ?? []).filter((room) => room.floor === floor),
  })).filter((group) => group.rooms.length), [data])

  if (loading && !data) return <div className="admin-page"><LoadingState label="Đang tải sơ đồ phòng…" /></div>
  if (error && !data) return <div className="admin-page"><ErrorState message={error} onRetry={load} /></div>
  return <div className="admin-page room-map-page">
    <div className="admin-page__header"><div><span className="eyebrow">VẬN HÀNH · PHÒNG</span><h1>Sơ đồ phòng</h1><p>Theo dõi tình trạng lưu trú, vệ sinh và bảo trì theo tầng.</p></div></div>
    {error && <ErrorState message={error} onRetry={load} />}
    <div className="metric-grid room-map__summary">
      <article><small>Tổng phòng</small><strong>{data?.summary?.totalRooms ?? 0}</strong></article>
      {Object.entries(data?.summary?.byOccupancy ?? {}).map(([status, count]) => <article key={status}><small>{occupancyLabels[status] ?? status}</small><strong>{count}</strong></article>)}
    </div>
    <section className="room-map__filters" aria-label="Bộ lọc sơ đồ phòng">
      <label>Tầng<select aria-label="Lọc theo tầng" value={filters.floor} onChange={(event) => setFilters((current) => ({ ...current, floor: event.target.value }))}><option value="">Tất cả tầng</option>{data?.floors?.map((floor) => <option key={floor} value={floor}>Tầng {floor}</option>)}</select></label>
      <label>Vệ sinh<select aria-label="Lọc theo vệ sinh" value={filters.housekeepingStatus} onChange={(event) => setFilters((current) => ({ ...current, housekeepingStatus: event.target.value }))}><option value="">Tất cả tình trạng</option>{housekeepingStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
      <label>Bảo trì<select aria-label="Lọc theo bảo trì" value={filters.maintenanceStatus} onChange={(event) => setFilters((current) => ({ ...current, maintenanceStatus: event.target.value }))}><option value="">Tất cả tình trạng</option>{maintenanceStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
      <label>Lưu trú<select aria-label="Lọc theo lưu trú" value={filters.occupancyStatus} onChange={(event) => setFilters((current) => ({ ...current, occupancyStatus: event.target.value }))}><option value="">Tất cả tình trạng</option>{Object.entries(occupancyLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}</select></label>
    </section>
    {loading && <LoadingState label="Đang cập nhật bộ lọc…" compact />}
    {!loading && data?.rooms?.length === 0 && <EmptyState title="Không tìm thấy phòng" message="Thử thay đổi bộ lọc để xem các phòng khác." />}
    {groupedRooms.map(({ floor, rooms }) => <section className="room-map__floor" key={floor} aria-labelledby={`floor-${floor}`}>
      <h2 id={`floor-${floor}`}>Tầng {floor}<span>{rooms.length} phòng</span></h2>
      <div className="room-map__grid">{rooms.map((room) => <article className="room-map__card" key={room.id}>
        <div className="room-map__card-head"><strong>{room.roomNumber}</strong><StatusBadge kind={room.status === 'ACTIVE' ? 'active' : 'inactive'}>{room.status === 'ACTIVE' ? 'Đang hoạt động' : 'Ngừng hoạt động'}</StatusBadge></div>
        <h3>{room.name}</h3><p>{room.roomType} · {room.capacity} khách</p>
        <div className="room-map__badges"><StatusBadge kind="occupancy">{occupancyLabels[room.occupancyStatus] ?? room.occupancyStatus}</StatusBadge><StatusBadge kind="housekeeping">{room.housekeepingStatus}</StatusBadge><StatusBadge kind="maintenance">{room.maintenanceStatus}</StatusBadge></div>
        {role !== 'HOUSEKEEPING' && room.bookingCode && <small>Mã booking: {room.bookingCode}</small>}
        {canUpdateHousekeeping && <div className="room-map__actions">
          <label>Vệ sinh<select aria-label={`Vệ sinh phòng ${room.roomNumber}`} disabled={updatingRoom === room.id} value={room.housekeepingStatus} onChange={(event) => updateStatus(room, { housekeepingStatus: event.target.value })}>{housekeepingStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>
          {canManageMaintenance ? <label>Bảo trì<select aria-label={`Bảo trì phòng ${room.roomNumber}`} disabled={updatingRoom === room.id} value={room.maintenanceStatus} onChange={(event) => updateStatus(room, { maintenanceStatus: event.target.value })}>{maintenanceStatuses.map((status) => <option key={status}>{status}</option>)}</select></label> : room.maintenanceStatus !== 'NEEDED' && <button className="button button--small button--outline" disabled={updatingRoom === room.id} onClick={() => updateStatus(room, { maintenanceStatus: 'NEEDED' })}>Báo bảo trì</button>}
        </div>}
      </article>)}</div>
    </section>)}
  </div>
}
