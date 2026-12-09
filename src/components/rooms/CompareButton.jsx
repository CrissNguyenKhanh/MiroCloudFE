import { ArrowLeftRight } from 'lucide-react'
import { useCompare } from '../../contexts/CompareContext'

export default function CompareButton({ room }) {
  const { roomIds, toggle } = useCompare()
  const pressed = roomIds.includes(room.id)
  return <button className="room-compare-button" type="button" aria-pressed={pressed}
    aria-label={pressed ? `Bỏ ${room.name} khỏi so sánh` : `Thêm ${room.name} vào so sánh`}
    onClick={() => toggle(room.id)}>
    <ArrowLeftRight size={16} aria-hidden="true" /> {pressed ? 'Bỏ so sánh' : 'So sánh'}
  </button>
}
