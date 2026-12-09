import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation as useCommerceTranslation } from 'react-i18next'
import commerceI18n from '../i18n'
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
  useCommerceTranslation('commerce')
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
          unavailable: result.status === 'fulfilled',
          message: result.status === 'rejected'
            ? getErrorMessage(result.reason)
            : commerceI18n.t('commerce:thach.compare.roomUnavailable'),
        })
      }
    })
    const allNetworkFailures = rooms.length === 0 && failures.length > 0 && failures.some((failure) => !failure.unavailable)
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
    return <div className="page-state-wrap"><LoadingState label={commerceI18n.t('commerce:thach.compare.loading')} /></div>
  }
  if (state.status === 'error') {
    return <div className="page-state-wrap"><ErrorState message={commerceI18n.t('commerce:thach.compare.loadError')} onRetry={loadRooms} /></div>
  }

  const rooms = state.rooms
  const cheapest = rooms.length ? Math.min(...rooms.map((room) => Number(room.pricePerNight) || 0)) : null
  const largest = rooms.length ? Math.max(...rooms.map((room) => Number(room.capacity) || 0)) : null
  const amenities = [...new Set(rooms.flatMap((room) => Array.isArray(room.amenities) ? room.amenities : []))]
    .sort((a, b) => a.localeCompare(b, commerceI18n.language || 'vi'))
  const stayQuery = new URLSearchParams({
    ...(checkIn ? { checkIn } : {}),
    ...(checkOut ? { checkOut } : {}),
    ...(guests ? { guests } : {}),
  }).toString()

  return (
    <div className="page page--soft compare-page">
      <div className="container">
        <Link className="text-link" to={`/rooms${stayQuery ? `?${stayQuery}` : ''}`}>{commerceI18n.t('commerce:thach.compare.backToRooms')}</Link>
        <span className="eyebrow">{commerceI18n.t('commerce:thach.compare.eyebrow')}</span>
        <h1>{commerceI18n.t('commerce:thach.compare.heading')}</h1>
        {state.failures.length > 0 && (
          <div className="compare-warning" role="status">
            <p>{commerceI18n.t('commerce:thach.compare.partialWarning')}</p>
            <button type="button" className="text-link" onClick={loadRooms}>{commerceI18n.t('commerce:thach.compare.retryLoad')}</button>
          </div>
        )}
        {rooms.length < 2 ? (
          <EmptyState
            title={commerceI18n.t('commerce:thach.compare.emptyTitle')}
            message={commerceI18n.t('commerce:thach.compare.emptyMessage')}
            action={<Link className="button button--navy" to={`/rooms${stayQuery ? `?${stayQuery}` : ''}`}>{commerceI18n.t('commerce:thach.compare.findRooms')}</Link>}
          />
        ) : (
          <div className="compare-table-scroll" role="region" aria-label={commerceI18n.t('commerce:thach.compare.tableAria')} tabIndex={0}>
            <table className="compare-table">
              <thead>
                <tr>
                  <th scope="col">{commerceI18n.t('commerce:thach.compare.criterion')}</th>
                  {rooms.map((room) => (
                    <th scope="col" key={room.id}>
                      <button type="button" className="compare-remove" aria-label={commerceI18n.t('commerce:thach.compare.removeAria', { name: room.name })}
                        onClick={() => removeFromComparison(room.id)}>{commerceI18n.t('commerce:thach.compare.removeRoom')}</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">{commerceI18n.t('commerce:thach.compare.photoAndName')}</th>
                  {rooms.map((room) => (
                    <td key={room.id}>
                      <div className="compare-room-image"><RoomCardImage room={room} /></div>
                      <strong>{room.name}</strong><small>{commerceI18n.t('commerce:thach.compare.roomPrefix', { number: room.roomNumber })}</small>
                    </td>
                  ))}
                </tr>
                <tr><th scope="row">{commerceI18n.t('commerce:thach.compare.roomType')}</th>{rooms.map((room) => <td key={room.id}>{room.type || room.roomType || '—'}</td>)}</tr>
                <tr>
                  <th scope="row">{commerceI18n.t('commerce:thach.compare.pricePerNight')}{hasStay && <small>{commerceI18n.t('commerce:thach.compare.totalNights', { count: nights })}</small>}</th>
                  {rooms.map((room) => (
                    <td key={room.id}>
                      {formatCurrency(room.pricePerNight)}
                      {Number(room.pricePerNight) === cheapest && <strong className="compare-best">{commerceI18n.t('commerce:thach.compare.lowestPrice')}</strong>}
                      {hasStay && <small>{formatCurrency(Number(room.pricePerNight) * nights)} {commerceI18n.t('commerce:thach.compare.perStay')}</small>}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{commerceI18n.t('commerce:thach.compare.capacity')}</th>
                  {rooms.map((room) => (
                    <td key={room.id}>
                      {commerceI18n.t('commerce:thach.compare.guestsCount', { count: room.capacity })}
                      {Number(room.capacity) === largest && <strong className="compare-best">{commerceI18n.t('commerce:thach.compare.largestCapacity')}</strong>}
                    </td>
                  ))}
                </tr>
                <tr><th scope="row">{commerceI18n.t('commerce:thach.compare.size')}</th>{rooms.map((room) => <td key={room.id}>{room.size ?? '—'} m²</td>)}</tr>
                <tr><th scope="row">{commerceI18n.t('commerce:thach.compare.bed')}</th>{rooms.map((room) => <td key={room.id}>{room.bed || '—'}</td>)}</tr>
                <tr><th scope="row">{commerceI18n.t('commerce:thach.compare.view')}</th>{rooms.map((room) => <td key={room.id}>{room.view || '—'}</td>)}</tr>
                <tr><th scope="row">{commerceI18n.t('commerce:thach.compare.floor')}</th>{rooms.map((room) => <td key={room.id}>{room.floor ?? '—'}</td>)}</tr>
                {amenities.map((amenity) => (
                  <tr key={amenity}>
                    <th scope="row">{amenity}</th>
                    {rooms.map((room) => (
                      <td key={room.id}>{(room.amenities ?? []).includes(amenity) ? commerceI18n.t('commerce:thach.compare.yes') : '—'}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row">{commerceI18n.t('commerce:thach.compare.link')}</th>
                  {rooms.map((room) => (
                    <td key={room.id}>
                      <Link className="text-link" to={`/rooms/${room.id}${stayQuery ? `?${stayQuery}` : ''}`}>{commerceI18n.t('commerce:thach.compare.viewRoom')}</Link>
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
