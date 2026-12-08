import { cn } from './cn'

export function Card({ children, padding = 'md', surface = 'default', className = '', ...props }) {
  return (
    <section
      className={cn(
        'ui-card',
        `ui-card--pad-${padding}`,
        `ui-card--${surface}`,
        className,
      )}
      {...props}
    >
      {children}
    </section>
  )
}

export function CardHeader({ title, subtitle, eyebrow, actions = null, className = '' }) {
  return (
    <div className={cn('ui-card__header', className)}>
      <div className="ui-card__heading">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        {title && <h2>{title}</h2>}
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="ui-card__actions">{actions}</div>}
    </div>
  )
}

export function CardBody({ children, className = '' }) {
  return <div className={cn('ui-card__body', className)}>{children}</div>
}

export function CardFooter({ children, className = '' }) {
  return <div className={cn('ui-card__footer', className)}>{children}</div>
}
