import { AlertTriangle, BedDouble, LoaderCircle, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import '../../i18n'

export function LoadingState({ label, compact = false }) {
  const { t } = useTranslation('common')
  return (
    <div className={`state-card${compact ? ' state-card--compact' : ''}`} role="status">
      <LoaderCircle className="spin" size={28} aria-hidden="true" />
      <p>{label ?? t('app.preparing')}</p>
    </div>
  )
}

export function EmptyState({ title, message, action }) {
  const { t } = useTranslation('common')
  return (
    <div className="state-card">
      <BedDouble size={34} aria-hidden="true" />
      <h2>{title ?? t('app.noData')}</h2>
      {message && <p>{message}</p>}
      {action}
    </div>
  )
}

export function ErrorState({ title, message, onRetry }) {
  const { t } = useTranslation('common')
  return (
    <div className="state-card state-card--error" role="alert">
      <AlertTriangle size={32} aria-hidden="true" />
      <h2>{title ?? t('app.loadErrorTitle')}</h2>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="button button--outline" onClick={onRetry}>
          <RotateCcw size={17} /> {t('app.retry')}
        </button>
      )}
    </div>
  )
}

export function FieldError({ id, children }) {
  if (!children) return null
  return <span className="field-error" id={id}>{children}</span>
}
