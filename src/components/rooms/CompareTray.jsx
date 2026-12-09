import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { useTranslation as useCommerceTranslation } from 'react-i18next'
import commerceI18n from '../../i18n'
import { api } from '../../api'
import { useCompare } from '../../contexts/CompareContext'
import '../../styles/room-compare.css'

export default function CompareTray() {
  useCommerceTranslation('commerce')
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

  return <aside className="compare-tray" aria-label={commerceI18n.t('commerce:thach.compare.trayAria')}>
    <div className="compare-tray__rooms">{rooms.map((room) => <span key={room.id} className="compare-tray__item">
      {room.name || room.id}<button type="button" aria-label={commerceI18n.t('commerce:thach.compare.removeAria', { name: room.name || room.id })} onClick={() => remove(room.id)}><X size={15} /></button>
    </span>)}</div>
    <div className="compare-tray__actions">{roomIds.length < 2 ? <button className="button button--copper" type="button" disabled>{commerceI18n.t('commerce:thach.compare.compareNow')}</button> : <Link className="button button--copper" to={compareUrl}>{commerceI18n.t('commerce:thach.compare.compareNow')}</Link>}
      <button className="button button--ghost" type="button" onClick={clear}>{commerceI18n.t('commerce:thach.compare.clearAll')}</button></div>
  </aside>
}
