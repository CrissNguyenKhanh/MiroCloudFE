import { useTranslation } from 'react-i18next'
import { getRoleMeta } from '../auth/rbac'
import { bookingStatusLabel } from '../../utils/booking'
import { cn } from './cn'

export function Badge({ children, tone = 'neutral', dot = false, className = '' }) {
  return (
    <span className={cn('ui-badge', `ui-badge--${tone}`, className)}>
      {dot && <span className="ui-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  )
}

const STATUS_CONFIG = {
  active: { labelKey: 'common:badgeStatuses.active', defaultLabel: 'Hoạt động', tone: 'success' },
  locked: { labelKey: 'common:badgeStatuses.locked', defaultLabel: 'Đã khóa', tone: 'danger' },
  confirmed: { labelKey: 'common:statuses.confirmed', tone: 'success' },
  pending: { labelKey: 'common:statuses.pending', tone: 'warning' },
  cancelled: { labelKey: 'common:statuses.cancelled', tone: 'danger' },
  completed: { labelKey: 'common:statuses.checked_out', tone: 'info' },
  visible: { labelKey: 'common:badgeStatuses.visible', defaultLabel: 'Đang hiển thị', tone: 'success' },
  hidden: { labelKey: 'common:badgeStatuses.hidden', defaultLabel: 'Đã ẩn', tone: 'neutral' },
  sent: { labelKey: 'common:badgeStatuses.sent', defaultLabel: 'Đã gửi', tone: 'success' },
  failed: { labelKey: 'common:badgeStatuses.failed', defaultLabel: 'Thất bại', tone: 'danger' },
  unread: { labelKey: 'common:badgeStatuses.unread', defaultLabel: 'Chưa đọc', tone: 'gold' },
  read: { labelKey: 'common:badgeStatuses.read', defaultLabel: 'Đã đọc', tone: 'neutral' },
}

export function StatusBadge({ status, label, className = '' }) {
  const { t, i18n } = useTranslation('common')
  const key = String(status ?? '').trim().toLowerCase()
  const config = STATUS_CONFIG[key]
  const resolvedLabel =
    label ??
    (config?.labelKey
      ? i18n.language?.startsWith('vi') && ['confirmed', 'pending', 'cancelled', 'completed'].includes(key)
        ? bookingStatusLabel(key)
        : t(config.labelKey, { defaultValue: config.defaultLabel ?? bookingStatusLabel(key) ?? status })
      : status ?? '—')

  if (['confirmed', 'pending', 'cancelled', 'completed'].includes(key) && !label) {
    return (
      <span className={cn('status-badge', `status-badge--${key}`, className)}>
        {resolvedLabel}
      </span>
    )
  }
  return (
    <Badge tone={config?.tone ?? 'neutral'} dot className={className}>
      {resolvedLabel}
    </Badge>
  )
}

export function RoleBadge({ role, showApiCode = false, className = '' }) {
  const { t } = useTranslation('common')
  const meta = getRoleMeta(role)
  if (!meta) {
    return (
      <Badge tone="neutral" className={className}>
        {role || t('app.noData')}
      </Badge>
    )
  }
  const translatedLabel = t(`roles.${meta.key}`, { defaultValue: meta.label })
  return (
    <Badge tone={meta.tone} className={className}>
      {showApiCode ? `${translatedLabel} (${meta.apiValue})` : translatedLabel}
    </Badge>
  )
}
