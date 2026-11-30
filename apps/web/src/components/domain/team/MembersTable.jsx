import { Users } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card.jsx'
import { EmptyState } from '../../ui/EmptyState.jsx'
import { Skeleton } from '../../ui/Skeleton.jsx'
import { StatusBadge } from '../../ui/StatusBadge.jsx'

function getInitials(fullName, email) {
  const source = String(fullName || email || '?').trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

function formatTimestamp(isoString) {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

function getRoleTone(role) {
  if (role === 'owner' || role === 'admin') return 'running'
  return 'neutral'
}

/**
 * Workspace members directory table highlighting the current operator and RBAC role badges.
 */
export function MembersTable({
  members = [],
  canManage = true,
  isLoading = false,
  currentUserId,
  currentUserEmail,
}) {
  if (!canManage) return null

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle>Workspace Members</CardTitle>
        <span className="text-[12px] tabular-nums text-muted">
          {members.length} {members.length === 1 ? 'member' : 'members'}
        </span>
      </CardHeader>

      {isLoading ? (
        <CardContent className="space-y-2.5">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      ) : members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No workspace members listed"
          description="Invite existing OpsCopilot users above by their registered email address to grant workspace access."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="h-9 bg-inset border-b border-subtle text-[11px] leading-4 font-medium uppercase tracking-[0.04em] text-muted">
                <th className="px-4 font-medium">Member</th>
                <th className="px-3 font-medium">Email</th>
                <th className="px-3 font-medium">Role</th>
                <th className="px-4 font-medium text-right">Joined</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => {
                const isCurrentUser =
                  (currentUserId && member._id === currentUserId) ||
                  (currentUserEmail && member.email === currentUserEmail)

                return (
                  <tr
                    key={member._id || member.email}
                    className="h-11 border-b border-subtle last:border-b-0 hover:bg-hover transition-colors"
                  >
                    <td className="px-4 py-2 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-5 w-5 rounded-full bg-inset border border-subtle text-[10px] font-medium text-secondary flex items-center justify-center shrink-0"
                          aria-hidden="true"
                        >
                          {getInitials(member.fullName, member.email)}
                        </span>
                        <span className="font-medium text-primary">
                          {member.fullName || 'Unknown User'}
                        </span>
                        {isCurrentUser && (
                          <span className="text-[11px] text-muted">(You)</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-[12px] font-mono text-secondary whitespace-nowrap">
                      {member.email}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <StatusBadge tone={getRoleTone(member.role)} dot={false}>
                        {member.role}
                      </StatusBadge>
                    </td>
                    <td
                      className="px-4 py-2 text-right tabular-nums text-[12px] text-secondary whitespace-nowrap"
                      title={member.joinedAt || undefined}
                    >
                      {formatTimestamp(member.joinedAt)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
