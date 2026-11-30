import { useState } from 'react'
import { AlertCircle, CheckCircle2, UserPlus } from 'lucide-react'
import { getApiErrorMessage } from '../../../api/index.js'
import { Button } from '../../ui/Button.jsx'
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card.jsx'
import { Input, Select } from '../../ui/Input.jsx'

/**
 * RBAC-gated workspace member invitation card with client-side email validation and API error mapping.
 */
export function InviteMemberCard({
  canManage = true,
  canAssignAdmin = false,
  workspaceId = 'none',
  onInvite,
}) {
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('agent')
  const [inviting, setInviting] = useState(false)
  const [feedback, setFeedback] = useState({ workspaceId: '', type: '', message: '' })

  if (!canManage) return null

  const workspaceScopeId = workspaceId || 'none'
  const effectiveInviteRole = !canAssignAdmin && inviteRole === 'admin' ? 'agent' : inviteRole
  const inviteError =
    feedback.workspaceId === workspaceScopeId && feedback.type === 'error'
      ? feedback.message
      : ''
  const inviteSuccess =
    feedback.workspaceId === workspaceScopeId && feedback.type === 'success'
      ? feedback.message
      : ''

  const handleInviteSubmit = async (event) => {
    event.preventDefault()
    const trimmedEmail = inviteEmail.trim()
    if (!trimmedEmail) {
      setFeedback({
        workspaceId: workspaceScopeId,
        type: 'error',
        message: 'User email is required to invite a member.',
      })
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFeedback({
        workspaceId: workspaceScopeId,
        type: 'error',
        message: 'Please enter a valid email address.',
      })
      return
    }
    if (typeof onInvite !== 'function') return

    const assignedRole = effectiveInviteRole

    setInviting(true)
    setFeedback({ workspaceId: workspaceScopeId, type: '', message: '' })
    try {
      const result = await onInvite({ email: trimmedEmail, role: assignedRole })
      if (result && (result.ok === false || result.success === false || result.error)) {
        setFeedback({
          workspaceId: workspaceScopeId,
          type: 'error',
          message: getApiErrorMessage(result.error || result),
        })
        return
      }
      setFeedback({
        workspaceId: workspaceScopeId,
        type: 'success',
        message: `Added ${trimmedEmail} as ${assignedRole}.`,
      })
      setInviteEmail('')
    } catch (err) {
      const statusCode = err?.statusCode ?? err?.response?.status
      const message = getApiErrorMessage(err)
      if (statusCode === 404) {
        setFeedback({
          workspaceId: workspaceScopeId,
          type: 'error',
          message: `404 User not found: ${message}`,
        })
      } else if (statusCode === 409) {
        setFeedback({
          workspaceId: workspaceScopeId,
          type: 'error',
          message: `409 Already a member: ${message}`,
        })
      } else {
        setFeedback({
          workspaceId: workspaceScopeId,
          type: 'error',
          message,
        })
      }
    } finally {
      setInviting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invite Member</CardTitle>
        <span className="text-[11px] text-muted">
          {canAssignAdmin
            ? 'Owner can invite agent, viewer, or admin'
            : 'Admin can invite agent or viewer'}
        </span>
      </CardHeader>
      <CardContent className="space-y-3">
        <form
          onSubmit={handleInviteSubmit}
          className="flex flex-col sm:flex-row sm:items-end gap-3"
          noValidate
        >
          <div className="flex-1 min-w-0">
            <label
              htmlFor="invite-member-email"
              className="block text-[12px] leading-4 font-medium text-primary mb-1.5"
            >
              User Email
            </label>
            <Input
              id="invite-member-email"
              type="email"
              placeholder="teammate@company.com"
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              disabled={inviting}
            />
          </div>

          <div className="w-full sm:w-44">
            <label
              htmlFor="invite-member-role"
              className="block text-[12px] leading-4 font-medium text-primary mb-1.5"
            >
              Role
            </label>
            <Select
              id="invite-member-role"
              value={effectiveInviteRole}
              onChange={(event) => setInviteRole(event.target.value)}
              disabled={inviting}
            >
              <option value="agent">agent</option>
              <option value="viewer">viewer</option>
              {canAssignAdmin && <option value="admin">admin</option>}
            </Select>
          </div>

          <Button type="submit" variant="primary" size="md" loading={inviting} className="h-9">
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Invite Member</span>
          </Button>
        </form>

        {inviteError && (
          <div
            role="alert"
            className="px-3 py-2 rounded-md bg-status-failed-bg border border-status-failed-border text-status-failed-text text-[12px] leading-4 flex items-start gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{inviteError}</span>
          </div>
        )}

        {inviteSuccess && (
          <div
            role="status"
            className="px-3 py-2 rounded-md bg-status-resolved-bg border border-status-resolved-border text-status-resolved-text text-[12px] leading-4 flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{inviteSuccess}</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
