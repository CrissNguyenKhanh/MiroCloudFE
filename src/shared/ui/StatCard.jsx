import { cn } from './cn'
import { Skeleton } from './Skeleton'

export function StatCard({
  label,
  value,
  sublabel = '',
  icon = null,
  tone = 'navy',
  loading = false,
  className = '',
}) {
  if (loading) {
    return (
      <article className={cn('ui-stat-card', className)} aria-busy="true">
        <Skeleton width="45%" height="14px" />
        <Skeleton width="60%" height="34px" />
        <Skeleton width="75%" height="12px" />
      </article>
    )
  }

  return (
    <article className={cn('ui-stat-card', `ui-stat-card--${tone}`, className)}>
      <div className="ui-stat-card__top">
        <span className="ui-stat-card__label">{label}</span>
        {icon && (
          <span className={cn('ui-stat-card__icon', `ui-stat-card__icon--${tone}`)} aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <strong className="ui-stat-card__value">{value ?? '—'}</strong>
      {sublabel && <em className="ui-stat-card__sublabel">{sublabel}</em>}
    </article>
  )
}
