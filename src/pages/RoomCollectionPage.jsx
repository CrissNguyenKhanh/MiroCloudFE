import { useCallback, useEffect, useState } from 'react'
import { useTranslation as useCommerceTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import commerceI18n from '../i18n'
import { api } from '../api'
import { getErrorMessage } from '../api/errors'
import RoomCard from '../components/rooms/RoomCard'
import { EmptyState, ErrorState, LoadingState } from '../components/common/States'

const collections = {
  wishlist: {
    titleKey: 'commerce:thach.collections.wishlistTitle',
    descriptionKey: 'commerce:thach.collections.wishlistDescription',
    emptyKey: 'commerce:thach.collections.emptyWishlist',
    load: () => api.rooms.wishlist(),
  },
  recentlyViewed: {
    titleKey: 'commerce:thach.collections.recentlyViewedTitle',
    descriptionKey: 'commerce:thach.collections.recentlyViewedDescription',
    emptyKey: 'commerce:thach.collections.emptyRecentlyViewed',
    load: () => api.rooms.recentlyViewed(),
  },
}

export default function RoomCollectionPage({ kind }) {
  useCommerceTranslation('commerce')
  const collection = collections[kind]
  const [rooms, setRooms] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')

  const loadRooms = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const result = await collection.load()
      setRooms(result.data)
      setStatus('success')
    } catch (loadError) {
      setError(getErrorMessage(loadError))
      setStatus('error')
    }
  }, [collection])

  useEffect(() => { loadRooms() }, [loadRooms])

  const removeSavedRoom = async (roomId) => {
    try {
      await api.rooms.removeFromWishlist(roomId)
      setRooms((current) => current.filter((room) => room.id !== roomId))
    } catch (removeError) {
      setError(getErrorMessage(removeError))
    }
  }

  return (
    <div className="page page--soft">
      <div className="container">
        <span className="eyebrow">{commerceI18n.t('commerce:thach.collections.eyebrow')}</span>
        <h1>{commerceI18n.t(collection.titleKey)}</h1>
        <p>{commerceI18n.t(collection.descriptionKey)}</p>
        {status === 'loading' && <LoadingState label={commerceI18n.t('commerce:thach.collections.loading')} />}
        {status === 'error' && <ErrorState message={error} onRetry={loadRooms} />}
        {status === 'success' && rooms.length === 0 && (
          <EmptyState title={commerceI18n.t('commerce:thach.collections.emptyTitle')} message={commerceI18n.t(collection.emptyKey)}
            action={<Link className="button button--navy" to="/rooms">{commerceI18n.t('commerce:thach.collections.exploreRooms')}</Link>} />
        )}
        {status === 'success' && rooms.length > 0 && (
          <div className="room-grid room-grid--results">
            {rooms.map((room) => (
              <RoomCard key={room.id} room={room} actions={kind === 'wishlist'
                ? <button className="room-compare-button" type="button" onClick={() => removeSavedRoom(room.id)}>{commerceI18n.t('commerce:thach.collections.removeFromWishlist')}</button>
                : null} />
            ))}
          </div>
        )}
        {error && status === 'success' && <p role="alert">{error}</p>}
      </div>
    </div>
  )
}
