import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { getErrorMessage } from '../api/errors'
import { EmptyState, ErrorState, LoadingState } from '../components/common/States'
import RoomCardImage from '../components/rooms/RoomCardImage'
import { useCompare } from '../contexts/CompareContext'
import { calculateNights, formatCurrency } from '../utils/date'
import '../styles/room-compare.css'

function uniqueRoomIds(params) {
  return [...new Set((params.get('rooms') || '').split(',').map((id) => id.trim()).filter(Boolean))].slice(0, 3)
}

export default function ComparePage() {
  const [params, setParams] = useSearchParams()
  const { roomIds: selectedRoomIds, remove, replace } = useCompare()
  const urlRoomIds = useMemo(() => uniqueRoomIds(params), [params])
  const hasRoomParam = params.has('rooms')
  const roomIds = hasRoomParam ? urlRoomIds : selectedRoomIds
  const checkIn = params.get('checkIn') || ''
  const checkOut = params.get('checkOut') || ''
  const guests = params.get('guests') || ''
  const nights = calculateNights(checkIn, checkOut)
  const hasStay = nights > 0
  const [state, setState] = useState({ status: 'loading', rooms: [], failures: [] })
  const requestRef = useRef(0)

  useEffect(() => {
    if (hasRoomParam && JSON.stringify(selectedRoomIds) !== JSON.stringify(urlRoomIds)) {
      replace(urlRoomIds)
    }
  }, [hasRoomParam, replace, selectedRoomIds, urlRoomIds])

  const loadRooms = useCallback(async () => {
    const requestId = ++requestRef.current
    if (!roomIds.length) {
      setState({ status: 'empty', rooms: [], failures: [] })
      return
    }
    setState((current) => ({ ...current, status: 'loading' }))
    const results = await Promise.allSettled(roomIds.map((id) => api.rooms.getById(id, {
      ...(checkIn ? { checkIn } : {}),
      ...(checkOut ? { checkOut } : {}),
      ...(guests ? { guests: Number(guests) } : {}),
    })))
    if (requestId !== requestRef.current) return
    const rooms = []
    const failures = []
    results.forEach((result, index) => {
      if (result.status === 'fulfilled' && result.value?.isBookable !== false && result.value?.active !== false) {
        rooms.push(result.value)
      } else {
        failures.push({
          id: roomIds[index],
          message: result.status === 'rejected' ? getErrorMessage(result.reason) : 'Phòng hiện không hoạt động.',
        })
      }
    })
    const allNetworkFailures = rooms.length === 0 && failures.length > 0
      && failures.some((failure) => !/không hoạt động/i.test(failure.message))
    setState({ status: allNetworkFailures ? 'error' : 'success', rooms, failures })
  }, [roomIds, checkIn, checkOut, guests])

  useEffect(() => {
    loadRooms()
    return () => { requestRef.current += 1 }
  }, [loadRooms])

  const removeFromComparison = (roomId) => {
    remove(roomId)
    const remaining = roomIds.filter((id) => id !== roomId)
    const next = new URLSearchParams(params)
    if (remaining.length) next.set('rooms', remaining.join(','))
    else next.delete('rooms')
    setParams(next)
  }

  if (state.status === 'loading') {
    return <div className="page-state-wrap"><LoadingState label="Đang tải thông tin so sánh…" /></div>
  }
  if (state.status === 'error') {
    return <div className="page-state-wrap"><ErrorState message="Chưa tải được thông tin các phòng." onRetry={loadRooms} /></div>
  }

  const rooms = state.rooms
  const cheapest = rooms.length ? Math.min(...rooms.map((room) => Number(room.pricePerNight) || 0)) : null
  const largest = rooms.length ? Math.max(...rooms.map((room) => Number(room.capacity) || 0)) : null
  const amenities = [...new Set(rooms.flatMap((room) => Array.isArray(room.amenities) ? room.amenities : []))]
    .sort((a, b) => a.localeCompare(b, 'vi'))
  const stayQuery = new URLSearchParams({
    ...(checkIn ? { checkIn } : {}),
    ...(checkOut ? { checkOut } : {}),
    ...(guests ? { guests } : {}),
  }).toString()

  return (
    <div className="page page--soft compare-page">
      <div className="container">
        <Link className="text-link" to={`/rooms${stayQuery ? `?${stayQuery}` : ''}`}>← Tìm phòng</Link>
        <span className="eyebrow">Lựa chọn của bạn</span>
        <h1>So sánh phòng</h1>
        {state.failures.length > 0 && (
          <div className="compare-warning" role="status">
            <p>Một số phòng không tải được hoặc không còn hoạt động nên đã được bỏ khỏi bảng.</p>
            <button type="button" className="text-link" onClick={loadRooms}>Thử tải lại</button>
          </div>
        )}
        {rooms.length < 2 ? (
          <EmptyState
            title="Cần ít nhất 2 phòng để so sánh"
            message="Hãy chọn thêm phòng từ danh sách tìm kiếm."
            action={<Link className="button button--navy" to={`/rooms${stayQuery ? `?${stayQuery}` : ''}`}>Tìm phòng</Link>}
          />
        ) : (
          <div className="compare-table-scroll" role="region" aria-label="Bảng so sánh phòng" tabIndex={0}>
            <table className="compare-table">
              <thead>
                <tr>
                  <th scope="col">Tiêu chí</th>
                  {rooms.map((room) => (
                    <th scope="col" key={room.id}>
                      <button type="button" className="compare-remove" aria-label={`Bỏ ${room.name} khỏi so sánh`}
                        onClick={() => removeFromComparison(room.id)}>Bỏ phòng</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Ảnh và tên</th>
                  {rooms.map((room) => (
                    <td key={room.id}>
                      <div className="compare-room-image"><RoomCardImage room={room} /></div>
                      <strong>{room.name}</strong><small>Phòng {room.roomNumber}</small>
                    </td>
                  ))}
                </tr>
                <tr><th scope="row">Hạng phòng</th>{rooms.map((room) => <td key={room.id}>{room.type || room.roomType || '—'}</td>)}</tr>
                <tr>
                  <th scope="row">Giá mỗi đêm{hasStay && <small>Tổng {nights} đêm</small>}</th>
                  {rooms.map((room) => (
                    <td key={room.id}>
                      {formatCurrency(room.pricePerNight)}
                      {Number(room.pricePerNight) === cheapest && <strong className="compare-best">Giá thấp nhất</strong>}
                      {hasStay && <small>{formatCurrency(Number(room.pricePerNight) * nights)} / kỳ nghỉ</small>}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Sức chứa</th>
                  {rooms.map((room) => (
                    <td key={room.id}>
                      {room.capacity} khách
                      {Number(room.capacity) === largest && <strong className="compare-best">Sức chứa lớn nhất</strong>}
                    </td>
                  ))}
                </tr>
                <tr><th scope="row">Diện tích</th>{rooms.map((room) => <td key={room.id}>{room.size ?? '—'} m²</td>)}</tr>
                <tr><th scope="row">Giường</th>{rooms.map((room) => <td key={room.id}>{room.bed || '—'}</td>)}</tr>
                <tr><th scope="row">Hướng nhìn</th>{rooms.map((room) => <td key={room.id}>{room.view || '—'}</td>)}</tr>
                <tr><th scope="row">Tầng</th>{rooms.map((room) => <td key={room.id}>{room.floor ?? '—'}</td>)}</tr>
                {amenities.map((amenity) => (
                  <tr key={amenity}>
                    <th scope="row">{amenity}</th>
                    {rooms.map((room) => (
                      <td key={room.id}>{(room.amenities ?? []).includes(amenity) ? 'Có' : '—'}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row">Liên kết</th>
                  {rooms.map((room) => (
                    <td key={room.id}>
                      <Link className="text-link" to={`/rooms/${room.id}${stayQuery ? `?${stayQuery}` : ''}`}>Xem phòng</Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
