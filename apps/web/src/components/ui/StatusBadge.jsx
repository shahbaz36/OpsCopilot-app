const BASE_TONE_CLASSES = {
  running: {
    badge: 'bg-status-running-bg border-status-running-border text-status-running-text',
    dot: 'bg-status-running-text',
  },
  grading: {
    badge: 'bg-status-grading-bg border-status-grading-border text-status-grading-text',
    dot: 'bg-status-grading-text',
  },
  awaiting_approval: {
    badge: 'bg-status-awaiting-approval-bg border-status-awaiting-approval-border text-status-awaiting-approval-text',
    dot: 'bg-status-awaiting-approval-text',
  },
  resolved: {
    badge: 'bg-status-resolved-bg border-status-resolved-border text-status-resolved-text',
    dot: 'bg-status-resolved-text',
  },
  failed: {
    badge: 'bg-status-failed-bg border-status-failed-border text-status-failed-text',
    dot: 'bg-status-failed-text',
  },
  neutral: {
    badge: 'bg-status-neutral-bg border-status-neutral-border text-status-neutral-text',
    dot: 'bg-status-neutral-text',
  },
}

const TONE_CLASSES = {
  ...BASE_TONE_CLASSES,
  info: BASE_TONE_CLASSES.running,
  warning: BASE_TONE_CLASSES.awaiting_approval,
  success: BASE_TONE_CLASSES.resolved,
  danger: BASE_TONE_CLASSES.failed,
}

/**
 * Compact semantic status badge with crisp 1px border and optional status dot.
 */
export function StatusBadge({
  tone = 'neutral',
  dot = true,
  className = '',
  children,
  ...props
}) {
  const styles = TONE_CLASSES[tone] || TONE_CLASSES.neutral

  return (
    <span
      className={`inline-flex items-center gap-1.5 h-5 px-2 rounded border text-[11px] leading-[14px] font-medium whitespace-nowrap ${styles.badge} ${className}`}
      {...props}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${styles.dot}`} aria-hidden="true" />}
      {children}
    </span>
  )
}
