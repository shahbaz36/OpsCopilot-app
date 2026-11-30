const BASE_CONTROL_CLASSES =
  'w-full bg-inset text-primary placeholder:text-muted border border-control rounded-md text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50 disabled:cursor-not-allowed'

/**
 * Single-line text input adhering to inset surface and 3:1 control border tokens.
 */
export function Input({
  type = 'text',
  invalid = false,
  className = '',
  ...props
}) {
  const borderOverride = invalid ? 'border-status-failed-text' : ''
  return (
    <input
      type={type}
      aria-invalid={invalid || undefined}
      className={`${BASE_CONTROL_CLASSES} h-9 px-3 ${borderOverride} ${className}`}
      {...props}
    />
  )
}

/**
 * Multi-line textarea control matching Input surface and focus rules.
 */
export function Textarea({
  invalid = false,
  rows = 4,
  className = '',
  ...props
}) {
  const borderOverride = invalid ? 'border-status-failed-text' : ''
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || undefined}
      className={`${BASE_CONTROL_CLASSES} min-h-[96px] px-3 py-2 leading-[1.45] resize-y ${borderOverride} ${className}`}
      {...props}
    />
  )
}

/**
 * Native select dropdown respecting color-scheme and high-contrast control borders.
 */
export function Select({
  invalid = false,
  wrapperClassName = '',
  className = '',
  children,
  ...props
}) {
  const borderOverride = invalid ? 'border-status-failed-text' : ''
  return (
    <div className={`relative w-full ${wrapperClassName}`}>
      <select
        aria-invalid={invalid || undefined}
        className={`${BASE_CONTROL_CLASSES} h-9 pl-3 pr-2.5 truncate cursor-pointer ${borderOverride} ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  )
}
