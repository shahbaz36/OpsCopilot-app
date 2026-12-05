import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FileText,
  Inbox,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  Sun,
  Users,
} from 'lucide-react'
import { useApp } from '../../../context/appContext.js'
import { useTheme } from '../../../theme/themeContext.js'
import { StatusBadge } from '../../ui/StatusBadge.jsx'

const TICKET_STATUS_TONES = {
  open: 'neutral',
  pending_review: 'awaiting_approval',
  approved: 'resolved',
  rejected: 'failed',
  closed: 'neutral',
}

const DOC_STATUS_TONES = {
  indexed: 'resolved',
  processing: 'running',
  failed: 'failed',
  uploaded: 'neutral',
}

function CommandPaletteDialog({ onClose }) {
  const { tickets = [], documents = [] } = useApp()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 10)
    return () => window.clearTimeout(timer)
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()

    const viewItems = [
      {
        id: 'view-overview',
        group: 'Views',
        title: 'Operations Overview',
        subtitle: 'KPIs and Needs Attention queue',
        icon: LayoutDashboard,
        action: () => navigate('/overview'),
      },
      {
        id: 'view-tickets',
        group: 'Views',
        title: 'Tickets',
        subtitle: 'Triage queue and HITL approvals',
        icon: Inbox,
        action: () => navigate('/tickets'),
      },
      {
        id: 'view-knowledge',
        group: 'Views',
        title: 'Knowledge Base',
        subtitle: 'Indexed policy PDF documents',
        icon: FileText,
        action: () => navigate('/knowledge'),
      },
      {
        id: 'view-team',
        group: 'Views',
        title: 'Team & Access',
        subtitle: 'Workspace members and RBAC roles',
        icon: Users,
        action: () => navigate('/team'),
      },
      {
        id: 'view-settings',
        group: 'Views',
        title: 'Workspace Settings',
        subtitle: 'Model, retrieval threshold, and IDs',
        icon: Settings,
        action: () => navigate('/settings'),
      },
      {
        id: 'action-theme',
        group: 'Preferences',
        title: theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        subtitle: 'Toggle workspace color palette',
        icon: theme === 'dark' ? Sun : Moon,
        action: () => toggleTheme(),
      },
    ].filter(
      (item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q),
    )

    const ticketItems = tickets
      .filter((t) => {
        if (!q) return true
        return (
          t.ticketNumber?.toLowerCase().includes(q) ||
          t.subject?.toLowerCase().includes(q) ||
          t.customerName?.toLowerCase().includes(q) ||
          t.customerEmail?.toLowerCase().includes(q)
        )
      })
      .slice(0, q ? 8 : 5)
      .map((t) => ({
        id: `ticket-${t._id}`,
        group: 'Tickets',
        title: t.subject,
        subtitle: `${t.customerName || t.customerEmail} · ${t.category}`,
        monoTag: t.ticketNumber,
        badgeTone: TICKET_STATUS_TONES[t.status] || 'neutral',
        badgeLabel: t.status,
        icon: Inbox,
        action: () => navigate(`/tickets/${t._id}`),
      }))

    const docItems = documents
      .filter((d) => !q || d.fileName?.toLowerCase().includes(q))
      .slice(0, q ? 6 : 3)
      .map((d) => ({
        id: `doc-${d._id}`,
        group: 'Documents',
        title: d.fileName,
        subtitle: `${d.chunkCount} chunks · v${d.version}`,
        badgeTone: DOC_STATUS_TONES[d.status] || 'neutral',
        badgeLabel: d.status,
        icon: FileText,
        action: () => navigate('/knowledge'),
      }))

    return [...viewItems, ...ticketItems, ...docItems]
  }, [query, tickets, documents, theme, navigate, toggleTheme])

  const activeIndex = results.length === 0 ? 0 : Math.min(selectedIndex, results.length - 1)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'ArrowDown') {
        event.preventDefault()
        setSelectedIndex((prev) => (results.length ? (prev + 1) % results.length : 0))
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setSelectedIndex((prev) =>
          results.length ? (prev - 1 + results.length) % results.length : 0,
        )
      } else if (event.key === 'Enter' && results[activeIndex]) {
        event.preventDefault()
        results[activeIndex].action()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [results, activeIndex, onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-[var(--overlay-backdrop)] backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-lg bg-surface border border-strong rounded-lg shadow-[var(--shadow-popover)] overflow-hidden"
      >
        <div className="h-11 px-3 border-b border-subtle flex items-center gap-2.5 bg-inset">
          <Search className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelectedIndex(0)
            }}
            placeholder="Jump to view, ticket number, customer, or policy PDF..."
            className="w-full bg-transparent text-[13px] text-primary placeholder:text-muted focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded bg-surface border border-subtle text-[10px] font-mono text-muted shrink-0">
            ESC
          </kbd>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-muted">
              No matching views, tickets, or documents.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {results.map((item, idx) => {
                const Icon = item.icon
                const isSelected = idx === activeIndex
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        item.action()
                        onClose()
                      }}
                      className={`w-full px-2.5 py-2 rounded-md flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-active border border-subtle text-primary'
                          : 'border border-transparent hover:bg-hover text-primary'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {item.monoTag && (
                              <span className="font-mono text-[11px] font-medium text-accent-text shrink-0">
                                {item.monoTag}
                              </span>
                            )}
                            <span className="text-[13px] font-medium truncate">{item.title}</span>
                          </div>
                          <p className="text-[11px] text-muted truncate">{item.subtitle}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.badgeLabel ? (
                          <StatusBadge tone={item.badgeTone} dot={false}>
                            {item.badgeLabel}
                          </StatusBadge>
                        ) : (
                          <span className="text-[11px] text-muted">{item.group}</span>
                        )}
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Keyboard-driven command palette (Cmd/Ctrl+K) searching views, tickets, and documents.
 */
export function CommandPalette() {
  const { commandOpen, setCommandOpen } = useApp()
  if (!commandOpen) return null
  return <CommandPaletteDialog onClose={() => setCommandOpen(false)} />
}
