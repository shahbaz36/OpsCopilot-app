const VARIANT_CLASSES = {
  line: 'h-3.5 w-full rounded bg-inset',
  block: 'h-20 w-full rounded-lg bg-inset border border-subtle',
  circle: 'h-8 w-8 rounded-full bg-inset',
}

/**
 * Flat tonal loading placeholder using solid inset surface.
 */
export function Skeleton({ variant = 'line', className = '', ...props }) {
  const variantClasses = VARIANT_CLASSES[variant] || VARIANT_CLASSES.line

  return (
    <div
      aria-hidden="true"
      className={`animate-pulse ${variantClasses} ${className}`}
      {...props}
    />
  )
}
