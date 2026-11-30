import { useMemo, useState } from 'react'
import {
  AlertCircle,
  FileText,
  Lock,
  Plus,
  Search,
} from 'lucide-react'
import { getApiErrorMessage } from '../api/index.js'
import { UploadPolicyModal } from '../components/domain/knowledge/UploadPolicyModal.jsx'
import { Button } from '../components/ui/Button.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { Input } from '../components/ui/Input.jsx'
import { Skeleton } from '../components/ui/Skeleton.jsx'
import { StatusBadge } from '../components/ui/StatusBadge.jsx'
import { useApp } from '../context/appContext.js'

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'indexed', label: 'Indexed' },
  { id: 'processing', label: 'Processing' },
  { id: 'failed', label: 'Failed' },
  { id: 'uploaded', label: 'Uploaded' },
]

const DOC_STATUS_CONFIG = {
  indexed: { tone: 'resolved', label: 'Indexed' },
  processing: { tone: 'running', label: 'Processing' },
  failed: { tone: 'failed', label: 'Failed' },
  uploaded: { tone: 'neutral', label: 'Uploaded' },
}

function formatFileSize(bytes) {
  const size = Number(bytes)
  if (!Number.isFinite(size) || size < 0) return '—'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(2)} MB`
}

function formatTimestamp(isoString) {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

/**
 * Policy PDF knowledge base view with search, status filter, and owner/admin upload modal.
 */
export function KnowledgeView() {
  const {
    membershipRole = 'viewer',
    documents = [],
    dataLoading,
    apiError,
  } = useApp()

  const canUpload = membershipRole === 'owner' || membershipRole === 'admin'
  const isLoading = Boolean(dataLoading)
  const isEmpty = !isLoading && documents.length === 0

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [uploadModalOpen, setUploadModalOpen] = useState(false)

  const statusCounts = useMemo(() => {
    const counts = { all: documents.length, indexed: 0, processing: 0, failed: 0, uploaded: 0 }
    for (const doc of documents) {
      if (doc?.status && doc.status in counts) {
        counts[doc.status] += 1
      }
    }
    return counts
  }, [documents])

  const filteredDocuments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return documents.filter((doc) => {
      if (statusFilter !== 'all' && doc.status !== statusFilter) {
        return false
      }
      if (!query) return true
      const nameMatch = String(doc.fileName || '').toLowerCase().includes(query)
      const noteMatch = String(doc.errorReason || '').toLowerCase().includes(query)
      return nameMatch || noteMatch
    })
  }, [documents, statusFilter, searchQuery])

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[18px] leading-6 font-semibold tracking-[-0.015em] text-primary">
            Knowledge Base
          </h1>
          <p className="mt-0.5 text-[13px] leading-[18px] text-secondary">
            Policy PDF documents indexed into workspace vector chunks
          </p>
        </div>

        {canUpload ? (
          <Button variant="primary" size="md" onClick={() => setUploadModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload Policy PDF</span>
          </Button>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-inset border border-subtle text-[12px] leading-4 text-secondary">
            <Lock className="h-3.5 w-3.5 text-muted shrink-0" aria-hidden="true" />
            <span>Read-only access ({membershipRole}) — uploads require owner or admin</span>
          </div>
        )}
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

      <div className="bg-surface border border-subtle rounded-lg overflow-hidden">
        <div className="px-3 py-2.5 border-b border-subtle flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          <div className="relative w-full lg:max-w-xs">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search policy documents"
              placeholder="Search filename or ingestion note..."
              className="h-8 pl-8 text-[12px]"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="Filter documents by status"
              className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-md bg-inset border border-subtle"
            >
              {STATUS_TABS.map((tab) => {
                const active = statusFilter === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`h-6 px-2 rounded text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                      active
                        ? 'bg-surface text-primary border border-subtle'
                        : 'text-secondary hover:text-primary border border-transparent'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="tabular-nums text-muted">{statusCounts[tab.id]}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2.5">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : isEmpty ? (
          <EmptyState
            icon={FileText}
            title="No policy documents uploaded"
            description="Upload PDF policy manuals or runbooks so OpsCopilot can embed chunks for Corrective RAG triage evaluation."
            action={
              canUpload ? (
                <Button variant="primary" size="md" onClick={() => setUploadModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Upload Policy PDF</span>
                </Button>
              ) : undefined
            }
          />
        ) : filteredDocuments.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching documents"
            description="No policy PDFs matched your current search query or status filter."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchQuery('')
                  setStatusFilter('all')
                }}
              >
                Reset filters
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="h-9 bg-inset border-b border-subtle text-[11px] leading-4 font-medium uppercase tracking-[0.04em] text-muted">
                  <th className="px-3.5 font-medium">File Name</th>
                  <th className="px-3 font-medium">Status</th>
                  <th className="px-3 font-medium text-right">Chunks</th>
                  <th className="px-3 font-medium text-right">Size</th>
                  <th className="px-3 font-medium">Version</th>
                  <th className="px-3 font-medium">Error / Notes</th>
                  <th className="px-3.5 font-medium text-right">Uploaded</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocuments.map((doc) => {
                  const statusMeta = DOC_STATUS_CONFIG[doc.status] || {
                    tone: 'neutral',
                    label: doc.status || 'Unknown',
                  }
                  const hasFailedError = doc.status === 'failed' && Boolean(doc.errorReason)

                  return (
                    <tr
                      key={doc._id}
                      className="min-h-11 border-b border-subtle last:border-b-0 hover:bg-hover transition-colors"
                    >
                      <td className="px-3.5 py-2.5 max-w-[300px]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-7 w-7 rounded bg-inset border border-subtle flex items-center justify-center text-muted shrink-0"
                            aria-hidden="true"
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </span>
                          <span
                            className="font-medium text-primary truncate"
                            title={doc.fileName}
                          >
                            {doc.fileName}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-primary whitespace-nowrap">
                        {doc.chunkCount ?? 0}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-secondary whitespace-nowrap">
                        {formatFileSize(doc.fileSize)}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-[12px] text-secondary whitespace-nowrap">
                        {`v${doc.version ?? 1}`}
                      </td>
                      <td className="px-3 py-2.5 max-w-[320px]">
                        {hasFailedError ? (
                          <span
                            className="text-[12px] leading-4 text-status-failed-text block"
                            title={doc.errorReason}
                          >
                            {doc.errorReason}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td
                        className="px-3.5 py-2.5 text-right tabular-nums text-[12px] text-secondary whitespace-nowrap"
                        title={doc.createdAt || undefined}
                      >
                        {formatTimestamp(doc.createdAt)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <UploadPolicyModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
      />
    </div>
  )
}

export default KnowledgeView
