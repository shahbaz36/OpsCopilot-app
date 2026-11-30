/**
 * Elevated surface card framed by a crisp 1px subtle border.
 */
export function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`bg-surface border border-subtle rounded-lg ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

/**
 * Card header band separated by a 1px bottom divider.
 */
export function CardHeader({ className = '', children, ...props }) {
  return (
    <div
      className={`px-4 py-3 border-b border-subtle flex items-center justify-between gap-3 ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

/**
 * Card title heading matching section-title typography scale.
 */
export function CardTitle({ as: Component = 'h3', className = '', children, ...props }) {
  return (
    <Component
      className={`text-[14px] leading-5 font-semibold tracking-[-0.01em] text-primary ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}

/**
 * Standard padded body slot for Card.
 */
export function CardContent({ className = '', children, ...props }) {
  return (
    <div className={`p-4 ${className}`} {...props}>
      {children}
    </div>
  )
}
