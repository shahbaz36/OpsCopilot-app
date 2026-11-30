/**
 * Key-value settings row supporting either value/mono shorthand or description + custom children.
 */
export function SettingRow({ label, description, value, mono = false, children }) {
  const renderedValue =
    children !== undefined && children !== null ? (
      children
    ) : mono ? (
      <code className="font-mono tabular-nums text-[12px] px-2 py-0.5 rounded bg-inset border border-subtle text-primary">
        {value ?? '—'}
      </code>
    ) : (
      (value ?? '—')
    )

  return (
    <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      <div className="min-w-0">
        <dt className="text-[13px] font-medium text-primary">{label}</dt>
        {description && (
          <p className="mt-0.5 text-[12px] leading-4 text-muted">{description}</p>
        )}
      </div>
      <dd className="text-[13px] text-primary sm:text-right shrink-0">{renderedValue}</dd>
    </div>
  )
}
