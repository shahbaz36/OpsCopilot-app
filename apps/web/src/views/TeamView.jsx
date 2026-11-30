import { AlertCircle, Lock, Shield } from 'lucide-react'
import { getApiErrorMessage } from '../api/index.js'
import { InviteMemberCard } from '../components/domain/team/InviteMemberCard.jsx'
import { MembersTable } from '../components/domain/team/MembersTable.jsx'
import { Card, CardContent } from '../components/ui/Card.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { Skeleton } from '../components/ui/Skeleton.jsx'
import { StatusBadge } from '../components/ui/StatusBadge.jsx'
import { useApp } from '../context/appContext.js'

function getRoleTone(role) {
  if (role === 'owner' || role === 'admin') return 'running'
  return 'neutral'
}

/**
 * Workspace members directory and RBAC-gated invitation panel.
 */
export function TeamView() {
  const {
    user,
    activeWorkspace,
    membershipRole = 'viewer',
    members = [],
    dataLoading,
    apiError,
    addMember,
  } = useApp()

  const isLoading = Boolean(dataLoading)
  const canManageTeam = membershipRole === 'owner' || membershipRole === 'admin'
  const canAssignAdmin = membershipRole === 'owner'

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[18px] leading-6 font-semibold tracking-[-0.015em] text-primary">
            Team &amp; Access
          </h1>
          <p className="mt-0.5 text-[13px] leading-[18px] text-secondary">
            Workspace members and RBAC roles
          </p>
        </div>

        <div className="inline-flex items-center gap-2">
          <span className="text-[12px] text-muted">Active role</span>
          <StatusBadge tone={getRoleTone(membershipRole)} dot={false}>
            {membershipRole}
          </StatusBadge>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-9 w-full" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-2.5">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        </div>
      ) : !canManageTeam ? (
        <Card>
          <EmptyState
            icon={Shield}
            title="Owner or admin role required"
            description={`Your current workspace role is "${membershipRole}". Viewing the member roster and inviting workspace members require "owner" or "admin" RBAC permissions.`}
            action={
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-inset border border-subtle text-[12px] text-secondary">
                <Lock className="h-3.5 w-3.5 text-muted shrink-0" aria-hidden="true" />
                <span>Protected by requireRole([&quot;owner&quot;, &quot;admin&quot;])</span>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          {apiError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-status-failed-bg border border-status-failed-border text-status-failed-text text-[12px] leading-4 flex items-center gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{getApiErrorMessage(apiError)}</span>
            </div>
          )}

          <InviteMemberCard
            canManage={canManageTeam}
            canAssignAdmin={canAssignAdmin}
            workspaceId={activeWorkspace?._id || 'none'}
            onInvite={addMember}
          />

          <MembersTable
            members={members}
            canManage={canManageTeam}
            isLoading={isLoading}
            currentUserId={user?._id}
            currentUserEmail={user?.email}
          />
        </>
      )}
    </div>
  )
}

export default TeamView
