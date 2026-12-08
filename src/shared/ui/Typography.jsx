import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from './cn'

export function Breadcrumb({ items = [], className = '' }) {
  if (!items.length) return null
  return (
    <nav className={cn('ui-breadcrumb', className)} aria-label="Đường dẫn trang">
      <ol>
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <li key={`${item.label}-${index}`}>
              {index > 0 && <ChevronRight size={14} aria-hidden="true" />}
              {item.to && !isLast ? (
                <Link to={item.to}>{item.label}</Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined}>{item.label}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export function SectionHeader({ eyebrow, title, description, actions = null, className = '' }) {
  return (
    <div className={cn('ui-section-header', className)}>
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        {title && <h2>{title}</h2>}
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="ui-section-header__actions">{actions}</div>}
    </div>
  )
}

export function PageHeader({ eyebrow, title, description, breadcrumbs = null, actions = null, meta = null, className = '' }) {
  return (
    <header className={cn('ui-page-header', className)}>
      <div className="ui-page-header__main">
        {breadcrumbs && <Breadcrumb items={breadcrumbs} />}
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <div className="ui-page-header__title-row">
          <h1>{title}</h1>
          {meta}
        </div>
        {description && <p className="ui-page-header__desc">{description}</p>}
      </div>
      {actions && <div className="ui-page-header__actions">{actions}</div>}
    </header>
  )
}
