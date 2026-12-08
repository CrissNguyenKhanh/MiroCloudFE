import { cn } from './cn'

export function Checkbox({ label, description, checked, onChange, disabled = false, className = '', id, ...props }) {
  return (
    <label className={cn('ui-checkbox', disabled && 'ui-checkbox--disabled', className)} htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        checked={Boolean(checked)}
        onChange={onChange}
        disabled={disabled}
        {...props}
      />
      <span className="ui-checkbox__copy">
        {label && <strong>{label}</strong>}
        {description && <small>{description}</small>}
      </span>
    </label>
  )
}

export function Switch({ label, description, checked = false, onChange, disabled = false, className = '', id, ...props }) {
  return (
    <div className={cn('ui-switch-row', disabled && 'ui-switch-row--disabled', className)}>
      {(label || description) && (
        <label className="ui-switch-row__copy" htmlFor={id}>
          {label && <strong>{label}</strong>}
          {description && <small>{description}</small>}
        </label>
      )}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        disabled={disabled}
        className={cn('ui-switch', checked && 'ui-switch--checked')}
        onClick={() => !disabled && onChange?.(!checked)}
        {...props}
      >
        <span className="ui-switch__thumb" />
      </button>
    </div>
  )
}
