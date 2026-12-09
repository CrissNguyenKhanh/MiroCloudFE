import { Heart } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { getErrorMessage } from '../../api/errors'
import { useOptionalAuth } from '../../contexts/AuthContext'

export default function RoomSaveButton({ room }) {
  const auth = useOptionalAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [saved, setSaved] = useState(false)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const authenticated = Boolean(auth?.isAuthenticated)

  const loadSavedState = useCallback(async () => {
    if (!authenticated || typeof api.rooms.wishlist !== 'function') return
    setStatus('loading')
    try {
      const result = await api.rooms.wishlist()
      setSaved(result.data.some((item) => item.id === room.id))
      setError('')
    } catch (loadError) {
      setError(getErrorMessage(loadError))
    } finally {
      setStatus('idle')
    }
  }, [authenticated, room.id])

  useEffect(() => {
    loadSavedState()
  }, [loadSavedState])

  const toggleSaved = async () => {
    if (!authenticated) {
      navigate('/login', { state: { from: `${location.pathname}${location.search}` } })
      return
    }
    if (status !== 'idle') return
    setStatus('saving')
    setError('')
    try {
      if (saved) await api.rooms.removeFromWishlist(room.id)
      else await api.rooms.addToWishlist(room.id)
      setSaved(!saved)
    } catch (saveError) {
      setError(getErrorMessage(saveError))
    } finally {
      setStatus('idle')
    }
  }

  return (
    <div className="room-save-control">
      <button className="room-compare-button" type="button" aria-pressed={saved}
        aria-label={saved ? `Bỏ ${room.name} khỏi yêu thích` : `Lưu ${room.name} vào yêu thích`}
        disabled={status !== 'idle'} onClick={toggleSaved}>
        <Heart size={16} aria-hidden="true" /> {saved ? 'Đã yêu thích' : 'Yêu thích'}
      </button>
      {error && <span role="alert">{error}</span>}
    </div>
  )
}
