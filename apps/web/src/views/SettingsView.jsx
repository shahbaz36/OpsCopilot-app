import { useNavigate } from 'react-router-dom'
import { AlertCircle, Info, Lock, Settings } from 'lucide-react'
import { getApiErrorMessage } from '../api/index.js'
import { Button } from '../components/ui/Button.jsx'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { SettingRow } from '../components/ui/SettingRow.jsx'
import { Skeleton } from '../components/ui/Skeleton.jsx'
import { StatusBadge } from '../components/ui/StatusBadge.jsx'
import { useApp } from '../context/appContext.js'

function formatThreshold(value) {
  if (value === null || value === undefined || value === '') return '—'
  const num = Number(value)
  return Number.isFinite(num) ? num.toFixed(2) : String(value)
}

/**
 * Read-only workspace configuration view mirroring GET /api/v1/ws/:workspaceId.
 */
export function SettingsView() {
  const navigate = useNavigate()
  const {
    activeWorkspace,
    membershipRole = 'viewer',
    dataLoading,
    apiError,
  } = useApp()

  const isLoading = Boolean(dataLoading)
  const isEmpty = !isLoading && !activeWorkspace

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[18px] leading-6 font-semibold tracking-[-0.015em] text-primary">
            Workspace Settings
          </h1>
          <p className="mt-0.5 text-[13px] leading-[18px] text-secondary">
            Read-only configuration returned by{' '}
            <code className="font-mono text-[12px] text-primary">GET /api/v1/ws/:workspaceId</code>
          </p>
        </div>

        <StatusBadge tone="neutral" dot={false}>
          <Lock className="h-3 w-3" aria-hidden="true" />
          <span>Read-only</span>
        </StatusBadge>
      </div>

      {apiError && !isLoading && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-lg bg-status-failed-bg border border-status-failed-border text-status-failed-text text-[12px] leading-4 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{getApiErrorMessage(apiError)}</span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-3">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-3">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </CardContent>
          </Card>
        </div>
      ) : isEmpty ? (
        <Card>
          <EmptyState
            icon={Settings}
            title="No workspace configuration available"
            description="Select or create a workspace to inspect its tenant identifiers and AI retrieval defaults."
            action={
              <Button variant="primary" size="md" onClick={() => navigate('/onboarding')}>
                Create Workspace
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Tenant Identity &amp; Access</CardTitle>
              <span className="text-[11px] font-mono text-muted">workspace</span>
            </CardHeader>
            <dl className="divide-y divide-subtle">
              <SettingRow
                label="Workspace Name"
                description="Human-readable label shown across navigation and triage queues."
              >
                <span className="font-medium text-primary">{activeWorkspace.name || '—'}</span>
              </SettingRow>

              <SettingRow
                label="Workspace Slug"
                description="Sanitized unique identifier ([a-z0-9-]) assigned at creation."
              >
                <code className="font-mono text-[12px] px-2 py-0.5 rounded bg-inset border border-subtle text-primary">
                  {activeWorkspace.slug || '—'}
                </code>
              </SettingRow>

              <SettingRow
                label="Workspace ID"
                description="Immutable MongoDB ObjectId used for tenant scoping."
              >
                <code className="font-mono tabular-nums text-[12px] text-secondary">
                  {activeWorkspace._id || '—'}
                </code>
              </SettingRow>

              <SettingRow
                label="Owner ID"
                description="User ID of the workspace creator with full RBAC privileges."
              >
                <code className="font-mono tabular-nums text-[12px] text-secondary">
                  {activeWorkspace.ownerId || '—'}
                </code>
              </SettingRow>

              <SettingRow
                label="Your Role"
                description="Effective RBAC role resolved for your active membership."
              >
                <StatusBadge
                  tone={
                    membershipRole === 'owner' || membershipRole === 'admin'
                      ? 'running'
                      : 'neutral'
                  }
                  dot={false}
                >
                  {membershipRole}
                </StatusBadge>
              </SettingRow>
            </dl>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>AI &amp; CRAG Configuration</CardTitle>
              <span className="text-[11px] font-mono text-muted">workspace.settings</span>
            </CardHeader>
            <dl className="divide-y divide-subtle">
              <SettingRow
                label="Default AI Model"
                description="Primary Gemini model used for LangGraph ticket classification and response drafting."
              >
                <code className="font-mono text-[12px] px-2 py-0.5 rounded bg-inset border border-subtle text-primary">
                  {activeWorkspace.settings?.defaultAiModel || '—'}
                </code>
              </SettingRow>

              <SettingRow
                label="Retrieval Threshold"
                description="Minimum CRAG relevance score required to treat retrieved policy chunks as sufficient."
              >
                <code className="font-mono tabular-nums text-[12px] px-2 py-0.5 rounded bg-inset border border-subtle text-primary">
                  {formatThreshold(activeWorkspace.settings?.retrievalThreshold)}
                </code>
              </SettingRow>
            </dl>
          </Card>

          <div className="rounded-lg bg-inset border border-subtle px-4 py-3 flex items-start gap-2.5 text-[12px] leading-[18px] text-muted">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-secondary" aria-hidden="true" />
            <span>
              Workspace settings updates and deletion are managed server-side. This screen reflects
              the live read-only projection returned by{' '}
              <code className="font-mono text-secondary">GET /api/v1/ws/:workspaceId</code>.
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

export default SettingsView
