import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, getErrorMessage } from '../../api'
import { EmptyState, ErrorState, LoadingState } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { addDays, formatDateVN, todayISO } from '../../utils/date'

const frontDeskRoles = ['RECEPTIONIST', 'MANAGER', 'ADMIN']
const stayLabels = { NOT_CHECKED_IN: 'Chưa check-in', CHECKED_IN: 'Đang lưu trú', CHECKED_OUT: 'Đã check-out' }

export default function OperationsCalendarPage() {
  const { user } = useAuth()
  const role = String(user?.role ?? '').toUpperCase()
  const [startDate, setStartDate] = useState(todayISO)
  const [floor, setFloor] = useState('')
  const [roomType, setRoomType] = useState('')
  const [data, setData] = useState(null)
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const endDate = addDays(startDate, 7)
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(startDate, index)), [startDate])

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const params = { startDate, endDate }
      if (floor) params.floor = floor
      if (roomType) params.roomType = roomType
      setData(await api.operations.getOperationsCalendar(params))
    } catch (reason) { setError(getErrorMessage(reason, 'Không thể tải lịch đặt phòng.')) }
    finally { setLoading(false) }
  }, [endDate, floor, roomType, startDate])
  useEffect(() => { load() }, [load])

  if (!frontDeskRoles.includes(role)) return <Navigate to="/forbidden" replace />
  if (loading && !data) return <div className="admin-page"><LoadingState label="Đang tải lịch đặt phòng…" /></div>
  if (error && !data) return <div className="admin-page"><ErrorState message={error} onRetry={load} /></div>

  return <div className="admin-page operations-calendar">
    <div className="admin-page__header"><div><span className="eyebrow">VẬN HÀNH · LỄ TÂN</span><h1>Lịch đặt phòng</h1><p>Lịch phòng theo ngày và trạng thái lưu trú.</p></div></div>
    <div className="operations-calendar__toolbar">
      <div className="operations-calendar__week-nav">
        <button type="button" className="button button--outline" onClick={() => setStartDate((date) => addDays(date, -7))}>Tuần trước</button>
        <button type="button" className="button button--outline" onClick={() => setStartDate(todayISO())}>Hôm nay</button>
        <button type="button" className="button button--outline" onClick={() => setStartDate((date) => addDays(date, 7))}>Tuần sau</button>
      </div>
      <label>Tầng<select aria-label="Lọc lịch theo tầng" value={floor} onChange={(event) => setFloor(event.target.value)}><option value="">Tất cả tầng</option>{data?.floors?.map((value) => <option key={value} value={value}>Tầng {value}</option>)}</select></label>
      <label>Hạng phòng<select aria-label="Lọc lịch theo hạng phòng" value={roomType} onChange={(event) => setRoomType(event.target.value)}><option value="">Tất cả hạng phòng</option>{data?.roomTypes?.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      <span className="operations-calendar__range">{formatDateVN(startDate)} – {formatDateVN(addDays(endDate, -1))}</span>
    </div>
    {error && <ErrorState message={error} onRetry={load} />}
    {loading && <LoadingState label="Đang cập nhật lịch…" compact />}
    {!loading && (data?.rooms?.length ?? 0) === 0 && <EmptyState title="Không có phòng" message="Không tìm thấy phòng phù hợp với bộ lọc." />}
    {(data?.rooms?.length ?? 0) > 0 && <div className="operations-calendar__scroll"><table className="operations-calendar__table">
      <thead><tr><th scope="col">Phòng</th>{days.map((day) => <th scope="col" key={day}><span>{formatDateVN(day, { weekday: 'short' })}</span><strong>{formatDateVN(day, { day: '2-digit', month: '2-digit' })}</strong></th>)}</tr></thead>
      <tbody>{data.rooms.map((room) => <tr key={room.id}><th scope="row"><strong>{room.roomNumber}</strong><span>{room.name}</span></th>{days.map((day) => {
        const bookings = (room.bookings ?? []).filter((booking) => booking.checkInDate <= day && booking.checkOutDate > day)
        return <td key={day}>{bookings.map((booking) => <button key={booking.bookingId} className={`operations-calendar__booking operations-calendar__booking--${booking.stayStatus.toLowerCase()}`} onClick={() => setSelectedBooking({ ...booking, roomNumber: room.roomNumber, roomName: room.name })} aria-label={`Booking ${booking.bookingCode}, phòng ${room.roomNumber}, ${stayLabels[booking.stayStatus]}`}><strong>{booking.bookingCode}</strong><span>{stayLabels[booking.stayStatus]}</span></button>)}</td>
      })}</tr>)}</tbody>
    </table></div>}
    {selectedBooking && <div className="operations-detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedBooking(null) }}><section className="operations-detail" role="dialog" aria-modal="true" aria-labelledby="calendar-detail-title"><button className="operations-detail__close" type="button" onClick={() => setSelectedBooking(null)} aria-label="Đóng chi tiết">×</button><span className="eyebrow">CHI TIẾT ĐẶT PHÒNG</span><h2 id="calendar-detail-title">{selectedBooking.bookingCode}</h2><dl><dt>Phòng</dt><dd>{selectedBooking.roomNumber} · {selectedBooking.roomName}</dd><dt>Nhận phòng</dt><dd>{formatDateVN(selectedBooking.checkInDate)}</dd><dt>Trả phòng</dt><dd>{formatDateVN(selectedBooking.checkOutDate)}</dd><dt>Số khách</dt><dd>{selectedBooking.guests}</dd><dt>Trạng thái lưu trú</dt><dd>{stayLabels[selectedBooking.stayStatus]}</dd></dl></section></div>}
  </div>
}
