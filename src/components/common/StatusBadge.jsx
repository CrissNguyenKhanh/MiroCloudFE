import { StatusBadge as SharedStatusBadge } from '../../shared/ui/Badges'

export default function StatusBadge({ status, label, className }) {
  return <SharedStatusBadge status={status} label={label} className={className} />
}
