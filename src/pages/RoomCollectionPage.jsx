import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { getErrorMessage } from '../api/errors'
import RoomCard from '../components/rooms/RoomCard'
import { EmptyState, ErrorState, LoadingState } from '../components/common/States'

const collections = {
  wishlist: {
    title: 'Phòng yêu thích',
    description: 'Những phòng bạn đã lưu để xem lại.',
    load: () => api.rooms.wishlist(),
  },
  recentlyViewed: {
    title: 'Đã xem gần đây',
    description: 'Tối đa 20 phòng bạn đã xem gần nhất.',
    load: () => api.rooms.recentlyViewed(),
  },
}

export default function RoomCollectionPage({ kind }) {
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
        <span className="eyebrow">Tài khoản của bạn</span>
        <h1>{collection.title}</h1>
        <p>{collection.description}</p>
        {status === 'loading' && <LoadingState label="Đang tải danh sách phòng…" />}
        {status === 'error' && <ErrorState message={error} onRetry={loadRooms} />}
        {status === 'success' && rooms.length === 0 && (
          <EmptyState title="Chưa có phòng nào" message={kind === 'wishlist' ? 'Lưu phòng bạn quan tâm để dễ dàng tìm lại.' : 'Các phòng bạn đã xem sẽ xuất hiện ở đây.'}
            action={<Link className="button button--navy" to="/rooms">Khám phá phòng</Link>} />
        )}
        {status === 'success' && rooms.length > 0 && (
          <div className="room-grid room-grid--results">
            {rooms.map((room) => (
              <RoomCard key={room.id} room={room} actions={kind === 'wishlist'
                ? <button className="room-compare-button" type="button" onClick={() => removeSavedRoom(room.id)}>Bỏ yêu thích</button>
                : null} />
            ))}
          </div>
        )}
        {error && status === 'success' && <p role="alert">{error}</p>}
      </div>
    </div>
  )
}
