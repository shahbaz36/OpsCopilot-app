import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  FileWarning,
  Inbox,
  Plus,
  RefreshCw,
} from "lucide-react";
import { useApp } from "../context/appContext.js";
import { getApiErrorMessage } from "../api/index.js";
import { Button } from "../components/ui/Button.jsx";
import { Card } from "../components/ui/Card.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { NewTicketModal } from "../components/domain/tickets/NewTicketModal.jsx";

const EMPTY_LIST = [];

const PRIORITY_BADGE_MAP = {
  urgent: { tone: "failed", label: "Urgent" },
  high: { tone: "awaiting_approval", label: "High" },
  medium: { tone: "running", label: "Medium" },
  low: { tone: "neutral", label: "Low" },
};

const POLICY_BADGE_MAP = {
  eligible: { tone: "resolved", label: "Eligible" },
  ineligible: { tone: "failed", label: "Ineligible" },
  escalation_required: { tone: "awaiting_approval", label: "Escalation Required" },
};

const PRIORITY_RANK = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function formatCompactDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/**
 * Workspace operations summary showing KPI metrics, active config strip, and Needs Attention queue.
 */
export function OverviewView() {
  const navigate = useNavigate();
  const {
    activeWorkspace,
    membershipRole,
    tickets = EMPTY_LIST,
    documents = EMPTY_LIST,
    dataLoading,
    apiError,
    refreshWorkspaceData,
  } = useApp();

  const [newTicketOpen, setNewTicketOpen] = useState(false);

  const isLoading = Boolean(dataLoading);
  const isEmpty = !isLoading && tickets.length === 0 && documents.length === 0;
  const canCreateTicket =
    membershipRole === "owner" ||
    membershipRole === "admin" ||
    membershipRole === "agent";

  const pendingReviewTickets = tickets
    .filter((ticket) => ticket.status === "pending_review")
    .slice()
    .sort((a, b) => {
      const rankDiff =
        (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

  const approvedCount = tickets.filter(
    (ticket) => ticket.status === "approved",
  ).length;
  const openCount = tickets.filter(
    (ticket) => ticket.status === "open",
  ).length;
  const rejectedCount = tickets.filter(
    (ticket) => ticket.status === "rejected",
  ).length;
  const urgentCount = tickets.filter(
    (ticket) => ticket.priority === "urgent",
  ).length;
  const indexedDocsCount = documents.filter(
    (doc) => doc.status === "indexed",
  ).length;
  const failedDocuments = documents.filter((doc) => doc.status === "failed");

  const attentionCount = pendingReviewTickets.length + failedDocuments.length;
  const thresholdValue =
    activeWorkspace?.settings?.retrievalThreshold != null
      ? Number(activeWorkspace.settings.retrievalThreshold).toFixed(2)
      : "0.70";
  const modelName =
    activeWorkspace?.settings?.defaultAiModel || "gemini-3.5-flash-lite";

  const kpiCards = [
    {
      label: "Pending Review",
      value: pendingReviewTickets.length,
      subtext:
        pendingReviewTickets.length > 0
          ? "Awaiting HITL sign-off"
          : "Queue clear",
    },
    {
      label: "Approved",
      value: approvedCount,
      subtext: "Dispatched responses",
    },
    {
      label: "Open / Rejected",
      value: openCount + rejectedCount,
      subtext: `${openCount} open · ${rejectedCount} rejected`,
    },
    {
      label: "Indexed Docs",
      value: indexedDocsCount,
      subtext: `of ${documents.length} policy PDFs`,
    },
    {
      label: "Total Tickets",
      value: tickets.length,
      subtext: `${urgentCount} urgent priority`,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[18px] leading-6 font-semibold tracking-[-0.015em] text-primary">
            Operations Overview
          </h1>
          <p className="mt-0.5 text-[13px] leading-[18px] text-muted">
            Real-time triage queue, CRAG policy indexing status, and items requiring operator sign-off.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="md"
            onClick={() => refreshWorkspaceData?.()}
            disabled={isLoading}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
          {canCreateTicket ? (
            <Button
              variant="primary"
              size="md"
              onClick={() => setNewTicketOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Ticket
            </Button>
          ) : (
            <StatusBadge tone="neutral" dot={false}>
              Read-only ({membershipRole || "viewer"})
            </StatusBadge>
          )}
        </div>
      </div>

      {activeWorkspace && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-surface border border-subtle text-[12px] text-secondary">
            <span className="text-muted">Workspace</span>
            <span className="font-medium text-primary">
              {activeWorkspace.name}
            </span>
            <span className="font-mono text-[11px] text-muted">
              ({activeWorkspace.slug})
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-surface border border-subtle text-[12px] text-secondary">
            <span className="text-muted">Model</span>
            <span className="font-mono text-[11px] text-primary">
              {modelName}
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-surface border border-subtle text-[12px] text-secondary">
            <span className="text-muted">Threshold</span>
            <span className="font-mono tabular-nums text-[11px] text-primary">
              {thresholdValue}
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-surface border border-subtle text-[12px] text-secondary">
            <span className="text-muted">Role</span>
            <span className="font-medium capitalize text-primary">
              {membershipRole || activeWorkspace.role || "viewer"}
            </span>
          </div>
        </div>
      )}

      {apiError && !isLoading && (
        <div className="bg-status-failed-bg border border-status-failed-border text-status-failed-text rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 text-[13px]">
          <span>{getApiErrorMessage(apiError)}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => refreshWorkspaceData?.()}
          >
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="bg-surface border border-subtle rounded-lg p-3.5 space-y-2.5"
              >
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-14" />
                <Skeleton className="h-3 w-28" />
              </div>
            ))}
          </div>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-4 w-24" />
            </div>
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="bg-surface border border-subtle rounded-lg px-3.5 py-2.5 flex items-center gap-3"
              >
                <Skeleton className="h-7 w-7 rounded-md shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </>
      ) : isEmpty ? (
        <Card>
          <EmptyState
            icon={Inbox}
            title="No workspace activity yet"
            description="Upload policy PDFs in Knowledge Base and submit a customer email to start automated LangGraph triage."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                {canCreateTicket && (
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => setNewTicketOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    New Ticket
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => navigate("/knowledge")}
                >
                  Open Knowledge Base
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <section aria-label="Workspace metrics">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {kpiCards.map((item) => (
                <div
                  key={item.label}
                  className="bg-surface border border-subtle rounded-lg p-3.5"
                >
                  <div className="text-[12px] leading-4 font-medium text-muted">
                    {item.label}
                  </div>
                  <div className="mt-1.5 text-[22px] leading-7 font-semibold tracking-[-0.02em] text-primary tabular-nums">
                    {item.value}
                  </div>
                  <div className="mt-1 text-[12px] leading-4 text-muted tabular-nums">
                    {item.subtext}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section aria-label="Needs Attention" className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-[14px] leading-5 font-semibold tracking-[-0.01em] text-primary">
                  Needs Attention
                </h2>
                <span className="inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 rounded bg-inset border border-subtle text-[11px] font-medium text-secondary tabular-nums">
                  {attentionCount}
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate("/tickets")}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-accent-text hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded"
              >
                All tickets
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {attentionCount === 0 ? (
              <div className="bg-surface border border-subtle rounded-lg px-4 py-6 flex items-center justify-center gap-2.5 text-[13px] text-muted">
                <CheckCircle2
                  className="h-4 w-4 text-status-resolved-text shrink-0"
                  aria-hidden="true"
                />
                <span>
                  No pending HITL approvals or failed policy documents in this workspace.
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                {pendingReviewTickets.map((ticket) => {
                  const priorityMeta =
                    PRIORITY_BADGE_MAP[ticket.priority] ||
                    PRIORITY_BADGE_MAP.medium;
                  const policyMeta = ticket.policyDetermination
                    ? POLICY_BADGE_MAP[ticket.policyDetermination]
                    : null;

                  return (
                    <button
                      key={ticket._id}
                      type="button"
                      onClick={() => navigate(`/tickets/${ticket._id}`)}
                      className="w-full text-left bg-surface border border-subtle rounded-lg hover:bg-hover px-3.5 py-2.5 flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      <div className="relative h-7 w-7 shrink-0 rounded-md bg-inset border border-subtle flex items-center justify-center text-secondary">
                        <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                        <span
                          className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-status-awaiting-approval-text ring-2 ring-surface"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] leading-[18px] font-medium text-primary truncate">
                          {ticket.subject}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] leading-4 text-muted tabular-nums">
                          <span className="font-mono font-medium text-secondary">
                            {ticket.ticketNumber}
                          </span>
                          <StatusBadge tone={priorityMeta.tone}>
                            {priorityMeta.label}
                          </StatusBadge>
                          {policyMeta && (
                            <StatusBadge tone={policyMeta.tone}>
                              {policyMeta.label}
                            </StatusBadge>
                          )}
                          <span className="truncate max-w-[200px]">
                            {ticket.customerName || ticket.customerEmail}
                          </span>
                          <span>·</span>
                          <span>{formatCompactDate(ticket.createdAt)}</span>
                        </div>
                      </div>

                      <ArrowRight
                        className="h-4 w-4 text-muted shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}

                {failedDocuments.map((doc) => (
                  <button
                    key={doc._id}
                    type="button"
                    onClick={() => navigate("/knowledge")}
                    className="w-full text-left bg-surface border border-subtle rounded-lg hover:bg-hover px-3.5 py-2.5 flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <div className="relative h-7 w-7 shrink-0 rounded-md bg-inset border border-subtle flex items-center justify-center text-status-failed-text">
                      <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                      <span
                        className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-status-failed-text ring-2 ring-surface"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] leading-[18px] font-medium text-primary truncate">
                        {doc.fileName}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] leading-4 text-muted tabular-nums">
                        <StatusBadge tone="failed">Ingestion Failed</StatusBadge>
                        <span className="text-status-failed-text truncate max-w-[540px]">
                          {doc.errorReason || "Document ingestion failed"}
                        </span>
                      </div>
                    </div>

                    <ArrowRight
                      className="h-4 w-4 text-muted shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <NewTicketModal
        open={newTicketOpen}
        onClose={() => setNewTicketOpen(false)}
      />
    </div>
  );
}

export default OverviewView;
