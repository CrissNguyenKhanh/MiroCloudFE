import { cn } from './cn'

export function Skeleton({ width = '100%', height = '16px', rounded = 'sm', className = '' }) {
  return (
    <span
      className={cn('ui-skeleton', `ui-skeleton--${rounded}`, className)}
      style={{ width, height }}
      aria-hidden="true"
    />
  )
}

export function SkeletonCards({ count = 4 }) {
  return (
    <div className="ui-stat-grid" aria-busy="true" aria-label="Đang tải thống kê">
      {Array.from({ length: count }, (_, index) => (
        <div className="ui-stat-card" key={index}>
          <Skeleton width="45%" height="14px" />
          <Skeleton width="55%" height="32px" />
          <Skeleton width="72%" height="12px" />
        </div>
      ))}
    </div>
  )
}

export function SkeletonTable({ columns = 5, rows = 5 }) {
  return (
    <div className="ui-skeleton-table" aria-busy="true" aria-label="Đang tải bảng dữ liệu">
      {Array.from({ length: rows }, (_, rowIndex) => (
        <div className="ui-skeleton-table__row" key={rowIndex}>
          {Array.from({ length: columns }, (_, colIndex) => (
            <Skeleton
              key={colIndex}
              width={colIndex === 0 ? '80%' : '65%'}
              height="16px"
            />
          ))}
        </div>
      ))}
    </div>
  )
}
