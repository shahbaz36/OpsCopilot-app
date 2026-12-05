import { Loader2 } from 'lucide-react'

const VARIANT_CLASSES = {
  primary: 'bg-accent text-on-accent border border-transparent hover:bg-accent-hover',
  secondary:
    'bg-secondary-bg text-secondary-text border border-secondary-border hover:bg-secondary-hover',
  ghost: 'bg-transparent text-secondary border border-transparent hover:bg-hover hover:text-primary',
  danger: 'bg-status-failed-bg text-status-failed-text border border-status-failed-border hover:border-status-failed-text',
}

const SIZE_CLASSES = {
  sm: 'h-7 px-2.5 text-[12px] leading-4',
  md: 'h-8 px-3 text-[13px] leading-4',
}

/**
 * Utilitarian flat button supporting primary, secondary, ghost, and danger variants.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  className = '',
  children,
  ...props
}) {
  const variantClasses = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
  const sizeClasses = SIZE_CLASSES[size] || SIZE_CLASSES.md
  const isDisabled = disabled || loading

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap select-none cursor-pointer transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${variantClasses} ${sizeClasses} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
}
