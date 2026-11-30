import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Users,
} from 'lucide-react'
import { useApp } from '../../../context/appContext.js'
import { Button } from '../../ui/Button.jsx'
import { Select } from '../../ui/Input.jsx'
import { BrandMark } from '../auth/BrandMark.jsx'
import { CreateWorkspaceModal } from '../workspaces/CreateWorkspaceModal.jsx'

function getInitials(fullName) {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'OP'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

/**
 * Collapsible primary navigation sidebar (224px expanded / 60px icon rail).
 */
export function Sidebar() {
  const {
    user,
    workspaces = [],
    activeWorkspaceId,
    setActiveWorkspaceId,
    activeWorkspace,
    membershipRole,
    tickets = [],
    signout,
  } = useApp()

  const { pathname } = useLocation()
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const navigate = useNavigate()

  const [collapsed, setCollapsed] = useState(false)
  const [wsModalOpen, setWsModalOpen] = useState(false)

  const pendingReviewCount = useMemo(
    () => tickets.filter((ticket) => ticket.status === 'pending_review').length,
    [tickets],
  )

  const canManageTeam = membershipRole === 'owner' || membershipRole === 'admin'

  const navSections = useMemo(
    () => [
      {
        label: 'Overview',
        items: [
          {
            id: 'overview',
            label: 'Overview',
            path: '/overview',
            icon: LayoutDashboard,
            active: normalizedPath === '/overview',
          },
        ],
      },
      {
        label: 'Operations',
        items: [
          {
            id: 'tickets',
            label: 'Tickets',
            path: '/tickets',
            icon: Inbox,
            active: normalizedPath === '/tickets' || normalizedPath.startsWith('/tickets/'),
            badge: pendingReviewCount > 0 ? pendingReviewCount : null,
          },
        ],
      },
      {
        label: 'Knowledge',
        items: [
          {
            id: 'knowledge',
            label: 'Documents',
            path: '/knowledge',
            icon: FileText,
            active: normalizedPath === '/knowledge',
          },
        ],
      },
      {
        label: 'Admin',
        items: [
          {
            id: 'team',
            label: 'Team',
            path: '/team',
            icon: Users,
            active: normalizedPath === '/team',
            badgeText: canManageTeam ? null : 'RBAC',
          },
          {
            id: 'settings',
            label: 'Settings',
            path: '/settings',
            icon: Settings,
            active: normalizedPath === '/settings',
          },
        ],
      },
    ],
    [normalizedPath, pendingReviewCount, canManageTeam],
  )

  const handleWorkspaceSelect = (event) => {
    const val = event.target.value
    if (val === '__new__') {
      setWsModalOpen(true)
      return
    }
    setActiveWorkspaceId(val)
  }

  return (
    <>
      <aside
        className={`${
          collapsed ? 'w-[60px]' : 'w-56'
        } h-full bg-surface border-r border-subtle flex flex-col shrink-0 select-none transition-[width] duration-150`}
      >
        <div
          className={`h-12 border-b border-subtle flex items-center shrink-0 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-3'
          }`}
        >
          {!collapsed && (
            <button
              type="button"
              onClick={() => navigate('/overview')}
              className="flex items-center gap-2 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-md"
            >
              <BrandMark compact />
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="h-7 w-7 rounded-md border border-subtle bg-canvas hover:bg-hover text-muted hover:text-primary flex items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="px-2.5 py-2.5 border-b border-subtle shrink-0">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              title={activeWorkspace?.name || 'Switch workspace'}
              aria-label={activeWorkspace?.name || 'Switch workspace'}
              className="mx-auto h-9 w-9 rounded-md bg-inset border border-control hover:bg-hover text-[11px] font-semibold text-primary flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {getInitials(activeWorkspace?.name || 'WS')}
            </button>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] font-medium uppercase tracking-[0.05em] text-muted">
                  Workspace
                </span>
                <button
                  type="button"
                  onClick={() => setWsModalOpen(true)}
                  title="New workspace"
                  aria-label="New workspace"
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-accent-text hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  New
                </button>
              </div>
              <Select
                aria-label="Active workspace"
                value={activeWorkspaceId || ''}
                onChange={handleWorkspaceSelect}
                className="h-9 pr-2.5 truncate text-[12px] font-medium"
              >
                {workspaces.map((ws) => (
                  <option key={ws._id} value={ws._id}>
                    {ws.name}
                  </option>
                ))}
                <option value="__new__">+ New Workspace</option>
              </Select>
            </div>
          )}
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto px-2 py-3 space-y-4"
        >
          {navSections.map((section) => (
            <div key={section.label} className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 pb-0.5 text-[11px] font-medium uppercase tracking-[0.05em] text-muted">
                  {section.label}
                </div>
              )}
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => navigate(item.path)}
                        title={collapsed ? item.label : undefined}
                        aria-current={item.active ? 'page' : undefined}
                        className={`w-full h-8 rounded-md flex items-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                          collapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                        } ${
                          item.active
                            ? 'bg-active text-primary border border-subtle font-medium'
                            : 'text-secondary border border-transparent hover:bg-hover hover:text-primary'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                          {!collapsed && (
                            <span className="text-[13px] leading-4 truncate">{item.label}</span>
                          )}
                        </span>
                        {!collapsed && item.badge !== null && item.badge !== undefined && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-status-awaiting-approval-bg border border-status-awaiting-approval-border text-status-awaiting-approval-text text-[11px] leading-none font-medium tabular-nums">
                            {item.badge}
                          </span>
                        )}
                        {!collapsed && item.badgeText && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-inset border border-subtle text-muted text-[10px] leading-none font-medium">
                            {item.badgeText}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-auto border-t border-subtle p-2.5 shrink-0">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div
                title={`${user?.fullName || 'Operator'} (${membershipRole})`}
                className="h-8 w-8 rounded-full bg-inset border border-subtle flex items-center justify-center text-[11px] font-semibold text-primary"
              >
                {getInitials(user?.fullName)}
              </div>
              <button
                type="button"
                onClick={signout}
                title="Sign out"
                aria-label="Sign out"
                className="h-8 w-8 rounded-md border border-transparent hover:bg-hover text-muted hover:text-primary flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 px-1.5 py-1 rounded-md bg-canvas border border-subtle">
                <div className="h-7 w-7 rounded-full bg-inset border border-subtle flex items-center justify-center text-[11px] font-semibold text-primary shrink-0">
                  {getInitials(user?.fullName)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[12px] font-medium text-primary truncate">
                      {user?.fullName || 'Operator'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-inset border border-subtle text-[10px] leading-none font-medium uppercase text-muted shrink-0">
                      {membershipRole}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted truncate">{user?.email || ''}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={signout}
                className="w-full justify-start text-muted"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          )}
        </div>
      </aside>

      <CreateWorkspaceModal open={wsModalOpen} onClose={() => setWsModalOpen(false)} />
    </>
  )
}
