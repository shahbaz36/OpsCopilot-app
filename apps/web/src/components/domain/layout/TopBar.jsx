import { useMemo } from 'react'
import { matchPath, useLocation, useNavigate } from 'react-router-dom'
import { Moon, Search, Sun } from 'lucide-react'
import { useApp } from '../../../context/appContext.js'
import { useTheme } from '../../../theme/themeContext.js'

const HEALTH_DOT_CLASSES = {
  running: 'bg-status-running-text',
  grading: 'bg-status-grading-text',
  awaiting_approval: 'bg-status-awaiting-approval-text',
  resolved: 'bg-status-resolved-text',
  failed: 'bg-status-failed-text',
  neutral: 'bg-status-neutral-text',
}

function getViewTitle(pathname, tickets) {
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const ticketMatch = matchPath('/tickets/:ticketId', normalizedPath)
  if (ticketMatch?.params?.ticketId) {
    const ticketIdParam = ticketMatch.params.ticketId
    const match = tickets.find(
      (t) => t._id === ticketIdParam || t.ticketNumber === ticketIdParam,
    )
    return match ? `Ticket ${match.ticketNumber}` : 'Ticket Detail'
  }

  switch (normalizedPath) {
    case '/overview':
      return 'Overview'
    case '/tickets':
      return 'Tickets'
    case '/knowledge':
      return 'Knowledge Base'
    case '/team':
      return 'Team & Access'
    case '/settings':
      return 'Settings'
    default:
      return 'Workspace'
  }
}

/**
 * Global 48px operational header with breadcrumbs, Cmd+K trigger, real queue status, and theme switch.
 */
export function TopBar() {
  const {
    activeWorkspace,
    membershipRole,
    tickets = [],
    apiError,
    setCommandOpen,
  } = useApp()
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()

  const viewTitle = useMemo(
    () => getViewTitle(location.pathname, tickets),
    [location.pathname, tickets],
  )
  const pendingReviewCount = useMemo(
    () => tickets.filter((ticket) => ticket.status === 'pending_review').length,
    [tickets],
  )

  const queueStatus = useMemo(() => {
    if (apiError) {
      return { tone: 'failed', label: 'API unreachable / sync error' }
    }
    if (pendingReviewCount > 0) {
      return { tone: 'awaiting_approval', label: `${pendingReviewCount} awaiting review` }
    }
    if (tickets.length > 0) {
      return { tone: 'resolved', label: 'Queue clear' }
    }
    return { tone: 'neutral', label: 'Connected' }
  }, [apiError, pendingReviewCount, tickets.length])

  const dotClass = HEALTH_DOT_CLASSES[queueStatus.tone] || HEALTH_DOT_CLASSES.neutral

  return (
    <header className="h-12 bg-surface border-b border-subtle px-4 flex items-center justify-between gap-4 shrink-0">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 text-[12px]">
        <button
          type="button"
          onClick={() => navigate('/overview')}
          className="text-muted hover:text-primary transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded"
        >
          OpsCopilot
        </button>
        <span className="text-muted" aria-hidden="true">
          /
        </span>
        <span className="text-muted truncate max-w-[160px]">
          {activeWorkspace?.name || 'Workspace'}
        </span>
        <span className="text-muted" aria-hidden="true">
          /
        </span>
        <span className="text-primary font-medium truncate">{viewTitle}</span>
      </nav>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="hidden sm:flex h-8 w-56 md:w-72 items-center justify-start gap-2 px-2.5 rounded-md bg-inset border border-control hover:border-strong text-[12px] text-muted transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Search tickets, docs, views...</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/tickets')}
          title="Open triage queue"
          className="h-7 px-2.5 rounded-md border border-subtle bg-canvas hover:bg-hover flex items-center gap-2 text-[12px] font-medium text-primary tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
          <span>{queueStatus.label}</span>
        </button>

        <span className="hidden md:inline-flex items-center h-7 px-2 rounded-md border border-subtle bg-inset text-[11px] font-medium uppercase tracking-[0.04em] text-secondary">
          {membershipRole}
        </span>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="h-8 w-8 rounded-md border border-secondary-border bg-secondary-bg hover:bg-secondary-hover text-secondary-text hover:text-primary flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  )
}
