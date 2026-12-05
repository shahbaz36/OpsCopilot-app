import { useEffect } from 'react'
import { X } from 'lucide-react'

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
}

/**
 * Accessible dialog overlay framed with a crisp 1px strong border and zero blur/heavy shadow.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  size = 'md',
  className = '',
  children,
}) {
  useEffect(() => {
    if (!open) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.()
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--overlay-backdrop)] backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${sizeClass} bg-surface border border-strong rounded-lg shadow-[var(--shadow-popover)] overflow-hidden ${className}`}
      >
        {(title || onClose) && (
          <div className="px-4 py-3 border-b border-subtle flex items-start justify-between gap-3">
            <div className="min-w-0">
              {title && (
                <h2 className="text-[14px] leading-5 font-semibold tracking-[-0.01em] text-primary">
                  {title}
                </h2>
              )}
              {description && (
                <p className="mt-0.5 text-[12px] leading-4 text-muted">{description}</p>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        <div className="p-4 max-h-[calc(100vh-12rem)] overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-4 py-3 border-t border-subtle bg-inset flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
