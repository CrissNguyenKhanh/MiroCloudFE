import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { api } from '../../api'
import { useCompare } from '../../contexts/CompareContext'
import '../../styles/room-compare.css'

export default function CompareTray() {
  const { roomIds, remove, clear } = useCompare()
  const location = useLocation()
  const [rooms, setRooms] = useState([])

  useEffect(() => {
    let active = true
    Promise.allSettled(roomIds.map((id) => api.rooms.getById(id))).then((results) => {
      if (active) setRooms(results.map((result, index) => result.status === 'fulfilled' ? result.value : { id: roomIds[index], name: roomIds[index] }))
    })
    return () => { active = false }
  }, [roomIds])

  if (!roomIds.length) return null
  const params = new URLSearchParams(location.search)
  params.set('rooms', roomIds.join(','))
  const compareUrl = `/compare?${params.toString()}`

  return <aside className="compare-tray" aria-label="Khay so sánh phòng">
    <div className="compare-tray__rooms">{rooms.map((room) => <span key={room.id} className="compare-tray__item">
      {room.name || room.id}<button type="button" aria-label={`Bỏ ${room.name || room.id} khỏi so sánh`} onClick={() => remove(room.id)}><X size={15} /></button>
    </span>)}</div>
    <div className="compare-tray__actions">{roomIds.length < 2 ? <button className="button button--copper" type="button" disabled>So sánh ngay</button> : <Link className="button button--copper" to={compareUrl}>So sánh ngay</Link>}
      <button className="button button--ghost" type="button" onClick={clear}>Xóa hết</button></div>
  </aside>
}
