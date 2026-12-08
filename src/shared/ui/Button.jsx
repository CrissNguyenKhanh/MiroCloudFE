import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from './cn'

const VARIANT_CLASSES = {
  primary: 'ui-btn--primary',
  navy: 'ui-btn--primary',
  accent: 'ui-btn--accent',
  copper: 'ui-btn--accent',
  outline: 'ui-btn--outline',
  ghost: 'ui-btn--ghost',
  subtle: 'ui-btn--subtle',
  danger: 'ui-btn--danger',
}

const SIZE_CLASSES = {
  sm: 'ui-btn--sm',
  md: 'ui-btn--md',
  lg: 'ui-btn--lg',
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon = null,
  rightIcon = null,
  to = null,
  className = '',
  type = 'button',
  ...props
}) {
  const classes = cn(
    'ui-btn',
    VARIANT_CLASSES[variant] ?? VARIANT_CLASSES.primary,
    SIZE_CLASSES[size] ?? SIZE_CLASSES.md,
    fullWidth && 'ui-btn--full',
    loading && 'ui-btn--loading',
    className,
  )

  const content = (
    <>
      {loading ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : leftIcon}
      <span>{children}</span>
      {!loading && rightIcon}
    </>
  )

  if (to && !disabled && !loading) {
    return (
      <Link className={classes} to={to} {...props}>
        {content}
      </Link>
    )
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {content}
    </button>
  )
}

export function IconButton({
  children,
  label,
  variant = 'ghost',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        'ui-icon-btn',
        `ui-icon-btn--${variant}`,
        `ui-icon-btn--${size}`,
        className,
      )}
      aria-label={label}
      title={props.title ?? label}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : children}
    </button>
  )
}
