import { cn } from './cn'
import { SkeletonTable } from './Skeleton'
import { EmptyState, ErrorState } from './States'

export function DataTable({
  columns = [],
  rows = [],
  rowKey = 'id',
  loading = false,
  error = '',
  onRetry = null,
  emptyTitle = 'Chưa có dữ liệu',
  emptyMessage = '',
  emptyAction = null,
  onRowClick = null,
  caption = '',
  loadingRows = 5,
  className = '',
}) {
  if (loading) {
    return (
      <div className={cn('ui-table-shell', className)}>
        <SkeletonTable columns={columns.length || 5} rows={loadingRows} />
      </div>
    )
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />
  }

  if (!rows.length) {
    return <EmptyState title={emptyTitle} message={emptyMessage} action={emptyAction} />
  }

  const getKey = (row, index) => (typeof rowKey === 'function' ? rowKey(row, index) : row?.[rowKey] ?? index)

  return (
    <div className={cn('ui-table-shell', className)}>
      <div className="ui-table-scroll">
        <table className="ui-table">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={cn(column.align && `ui-table__align-${column.align}`, column.headerClassName)}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const clickable = typeof onRowClick === 'function'
              return (
                <tr
                  key={getKey(row, index)}
                  className={cn(clickable && 'ui-table__row--clickable')}
                  onClick={clickable ? () => onRowClick(row) : undefined}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      data-label={typeof column.label === 'string' ? column.label : undefined}
                      className={cn(column.align && `ui-table__align-${column.align}`, column.cellClassName)}
                    >
                      {column.render ? column.render(row) : row?.[column.key] ?? '—'}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
