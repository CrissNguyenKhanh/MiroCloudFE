import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from './Button'
import { cn } from './cn'

export function Pagination({
  page = 1,
  limit = 20,
  total = null,
  itemCount = 0,
  onPageChange,
  ariaLabel,
  className = '',
}) {
  const { t, i18n } = useTranslation('common')
  const isEn = i18n.resolvedLanguage?.startsWith('en')
  const knownTotal = Number.isFinite(Number(total)) && Number(total) >= 0 ? Number(total) : null
  const totalPages = knownTotal !== null ? Math.max(1, Math.ceil(knownTotal / Math.max(1, limit))) : null
  const hasPrevious = page > 1
  const hasNext = knownTotal !== null ? page * limit < knownTotal : itemCount >= limit

  if (!hasPrevious && !hasNext) return null

  const start = itemCount > 0 ? (page - 1) * limit + 1 : 0
  const end = itemCount > 0 ? start + itemCount - 1 : 0

  return (
    <nav className={cn('ui-pagination', className)} aria-label={ariaLabel || (isEn ? 'Pagination' : 'Phân trang')}>
      <div className="ui-pagination__meta">
        {knownTotal !== null ? (
          <span>
            {isEn ? (
              <>
                Showing <strong>{start}–{end}</strong> of <strong>{knownTotal}</strong> · Page {page}/{totalPages}
              </>
            ) : (
              <>
                Hiển thị <strong>{start}–{end}</strong> / <strong>{knownTotal}</strong> mục · Trang {page}/{totalPages}
              </>
            )}
          </span>
        ) : (
          <span>{isEn ? `Page ${page}` : `Trang ${page}`}</span>
        )}
      </div>
      <div className="ui-pagination__controls">
        <Button
          variant="outline"
          size="sm"
          disabled={!hasPrevious}
          onClick={() => onPageChange?.(page - 1)}
          leftIcon={<ChevronLeft size={16} aria-hidden="true" />}
        >
          {t('pagination.prev')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!hasNext}
          onClick={() => onPageChange?.(page + 1)}
          rightIcon={<ChevronRight size={16} aria-hidden="true" />}
        >
          {t('pagination.next')}
        </Button>
      </div>
    </nav>
  )
}
