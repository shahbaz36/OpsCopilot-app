/**
 * OpsCopilot brand mark with optional subtitle and compact mode for sidebar headers.
 */
export function BrandMark({
  subtitle = 'AI Operations & Policy Triage',
  compact = false,
}) {
  return (
    <div className={`flex items-center ${compact ? 'gap-2 min-w-0' : 'gap-2.5'}`}>
      <div
        className={`${
          compact ? 'h-6 w-6' : 'h-7 w-7'
        } rounded-md bg-brand-mark-bg border border-brand-mark-border text-brand-mark-text flex items-center justify-center shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 20 20" fill="none" className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'}>
          <rect
            x="2.5"
            y="2.5"
            width="6"
            height="6"
            rx="1.2"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <rect
            x="11.5"
            y="2.5"
            width="6"
            height="6"
            rx="1.2"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <rect
            x="2.5"
            y="11.5"
            width="6"
            height="6"
            rx="1.2"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M11.5 14.5h6M14.5 11.5v6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className={compact ? 'min-w-0' : undefined}>
        <div
          className={
            compact
              ? 'text-[13px] font-semibold tracking-[-0.01em] text-primary truncate'
              : 'text-[14px] leading-4 font-semibold tracking-[-0.01em] text-primary'
          }
        >
          OpsCopilot
        </div>
        {!compact && subtitle && (
          <div className="text-[11px] leading-4 text-muted">{subtitle}</div>
        )}
      </div>
    </div>
  )
}
