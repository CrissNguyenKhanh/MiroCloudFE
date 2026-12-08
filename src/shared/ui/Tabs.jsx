import { cn } from './cn'

export function Tabs({ items = [], value, onChange, ariaLabel = 'Chuyển mục', className = '' }) {
  return (
    <div className={cn('ui-tabs', className)} role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            className={cn('ui-tab', active && 'ui-tab--active')}
            onClick={() => onChange?.(item.value)}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.count !== undefined && item.count !== null && (
              <span className="ui-tab__count">{item.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
