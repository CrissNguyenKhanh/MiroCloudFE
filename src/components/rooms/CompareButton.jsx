import { ArrowLeftRight } from 'lucide-react'
import { useTranslation as useCommerceTranslation } from 'react-i18next'
import commerceI18n from '../../i18n'
import { useOptionalCompare } from '../../contexts/CompareContext'

export default function CompareButton({ room }) {
  useCommerceTranslation('commerce')
  const compare = useOptionalCompare()
  if (!compare) return null
  const { roomIds, toggle } = compare
  const pressed = roomIds.includes(room.id)
  return <button className="room-compare-button" type="button" aria-pressed={pressed}
    aria-label={pressed
      ? commerceI18n.t('commerce:thach.compare.removeAria', { name: room.name })
      : commerceI18n.t('commerce:thach.compare.addAria', { name: room.name })}
    onClick={() => toggle(room.id)}>
    <ArrowLeftRight size={16} aria-hidden="true" /> {pressed ? commerceI18n.t('commerce:thach.compare.remove') : commerceI18n.t('commerce:thach.compare.add')}
  </button>
}
