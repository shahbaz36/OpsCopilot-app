import { isValidElement } from 'react'
import { Inbox } from 'lucide-react'

/**
 * Empty state layout with inset icon well, concise copy, and optional action slot.
 */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className = '',
}) {
  const renderIcon = () => {
    if (isValidElement(Icon)) {
      return Icon
    }
    if (typeof Icon === 'function' || (typeof Icon === 'object' && Icon !== null)) {
      const IconComponent = Icon
      return <IconComponent className="h-5 w-5" aria-hidden="true" />
    }
    return <Inbox className="h-5 w-5" aria-hidden="true" />
  }

  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-10 px-6 ${className}`}
    >
      <div className="h-10 w-10 rounded-lg bg-inset border border-subtle flex items-center justify-center text-muted mb-3">
        {renderIcon()}
      </div>
      {title && (
        <h3 className="text-[14px] leading-5 font-semibold tracking-[-0.01em] text-primary">
          {title}
        </h3>
      )}
      {description && (
        <p className="mt-1 max-w-sm text-[13px] leading-[18px] text-muted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
