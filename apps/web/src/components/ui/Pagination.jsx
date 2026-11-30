import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './Button.jsx'
import { Select } from './Input.jsx'

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 15, 25]

/**
 * Pure table footer pagination bar with optional page-size selector, range summary, and page buttons.
 */
export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  itemLabel = 'items',
}) {
  if (!totalItems || totalItems <= 0) return null

  const effectivePageSize = pageSize || 10
  const safeTotalPages = Math.max(1, totalPages || Math.ceil(totalItems / effectivePageSize))
  const safePage = Math.min(Math.max(1, page || 1), safeTotalPages)
  const startIndex = (safePage - 1) * effectivePageSize
  const rangeStart = startIndex + 1
  const rangeEnd = Math.min(startIndex + effectivePageSize, totalItems)

  return (
    <div className="min-h-10 px-3.5 py-2 border-t border-subtle bg-surface flex flex-wrap items-center justify-between gap-3 text-[12px] text-muted">
      <div className="flex items-center gap-2.5 tabular-nums">
        {typeof onPageSizeChange === 'function' && (
          <>
            <span>Show</span>
            <Select
              aria-label="Rows per page"
              wrapperClassName="w-[70px]!"
              className="h-[28px] pl-2 pr-2.5 text-[12px] tabular-nums"
              value={effectivePageSize}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </Select>
          </>
        )}
        <span>
          Showing <span className="text-primary font-medium">{rangeStart}–{rangeEnd}</span> of{' '}
          <span className="text-primary font-medium">{totalItems}</span>
          {itemLabel ? ` ${itemLabel}` : ''}
        </span>
      </div>

      <div className="flex items-center gap-1 tabular-nums">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange?.(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
        {Array.from({ length: safeTotalPages }).map((_, index) => {
          const pageNumber = index + 1
          const isActive = pageNumber === safePage
          return (
            <button
              key={pageNumber}
              type="button"
              onClick={() => onPageChange?.(pageNumber)}
              aria-current={isActive ? 'page' : undefined}
              className={`h-7 min-w-[28px] px-2 rounded-md border text-[12px] font-medium tabular-nums cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                isActive
                  ? 'bg-accent text-on-accent border-transparent'
                  : 'bg-surface text-secondary border-subtle hover:bg-hover hover:text-primary'
              }`}
            >
              {pageNumber}
            </button>
          )
        })}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange?.(Math.min(safeTotalPages, safePage + 1))}
          disabled={safePage >= safeTotalPages}
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
