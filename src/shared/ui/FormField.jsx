import { cn } from './cn'

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  optionalLabel = '',
  className = '',
  children,
}) {
  return (
    <div className={cn('ui-field', error && 'ui-field--error', className)}>
      {label && (
        <label className="ui-field__label" htmlFor={htmlFor}>
          <span>{label}</span>
          {required && (
            <span className="ui-field__required" aria-hidden="true">
              *
            </span>
          )}
          {optionalLabel && (
            <>
              {' '}
              <span className="ui-field__optional">{optionalLabel}</span>
            </>
          )}
        </label>
      )}
      {children}
      {hint && !error && <p className="ui-field__hint">{hint}</p>}
      {error && (
        <span className="field-error ui-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
