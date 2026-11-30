import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Inbox, RefreshCw } from "lucide-react";
import { useApp } from "../context/appContext.js";
import { getApiErrorMessage } from "../api/index.js";
import { Button } from "../components/ui/Button.jsx";
import { Card } from "../components/ui/Card.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { CustomerIntakeCard } from "../components/domain/tickets/CustomerIntakeCard.jsx";
import { HitlReviewCard } from "../components/domain/tickets/HitlReviewCard.jsx";
import { TriagePipelinePanel } from "../components/domain/tickets/TriagePipelinePanel.jsx";

const EMPTY_LIST = [];

const STATUS_BADGE_MAP = {
  pending_review: { tone: "awaiting_approval", label: "Pending Review" },
  approved: { tone: "resolved", label: "Approved" },
  rejected: { tone: "failed", label: "Rejected" },
  open: { tone: "running", label: "Open" },
  closed: { tone: "neutral", label: "Closed" },
};

const PRIORITY_BADGE_MAP = {
  urgent: { tone: "failed", label: "Urgent" },
  high: { tone: "awaiting_approval", label: "High" },
  medium: { tone: "running", label: "Medium" },
  low: { tone: "neutral", label: "Low" },
};

/**
 * Split-pane ticket triage workspace pairing customer intake + HITL controls with LangGraph inspector.
 */
export function TicketDetailView() {
  const navigate = useNavigate();
  const { ticketId } = useParams();
  const {
    activeWorkspace,
    membershipRole,
    tickets = EMPTY_LIST,
    dataLoading,
    apiError,
    resolveTicket,
    refreshWorkspaceData,
    triageResultsByTicketId,
    fetchTicketById,
  } = useApp();

  const ticketIdParam = ticketId || "";

  const listTicket = useMemo(() => {
    if (!ticketIdParam) return null;
    return (
      tickets.find(
        (item) =>
          item._id === ticketIdParam || item.ticketNumber === ticketIdParam,
      ) || null
    );
  }, [tickets, ticketIdParam]);

  const lookupKey =
    activeWorkspace?._id && ticketIdParam
      ? `${activeWorkspace._id}:${ticketIdParam}`
      : "";

  const [fetchState, setFetchState] = useState({
    key: "",
    ticket: null,
    error: null,
  });

  const shouldFetch =
    Boolean(lookupKey) &&
    !dataLoading &&
    !listTicket &&
    Boolean(fetchTicketById) &&
    fetchState.key !== lookupKey;

  useEffect(() => {
    if (!shouldFetch) return undefined;
    let cancelled = false;

    fetchTicketById(ticketIdParam)
      .then((res) => {
        if (cancelled) return;
        const fetched =
          res?.data?.ticket || res?.ticket || (res?._id ? res : null);
        setFetchState({ key: lookupKey, ticket: fetched, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        setFetchState({
          key: lookupKey,
          ticket: null,
          error: getApiErrorMessage(err),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [shouldFetch, lookupKey, ticketIdParam, fetchTicketById]);

  const ticket =
    listTicket || (fetchState.key === lookupKey ? fetchState.ticket : null);
  const directError = fetchState.key === lookupKey ? fetchState.error : null;
  const isLoading = Boolean(dataLoading) || shouldFetch;

  const handleRetry = () => {
    setFetchState({ key: "", ticket: null, error: null });
    refreshWorkspaceData?.();
  };

  if (isLoading) {
    return (
      <div className="bg-surface border border-subtle rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-subtle flex flex-wrap items-center gap-3">
          <Skeleton className="h-7 w-28 rounded-md" />
          <Skeleton className="h-5 w-16 rounded" />
          <Skeleton className="h-5 w-80" />
        </div>
        <div className="flex flex-col xl:flex-row">
          <div className="flex-1 p-4 space-y-4">
            <Skeleton variant="block" className="h-64" />
            <Skeleton variant="block" className="h-52" />
          </div>
          <div className="w-full xl:w-[410px] shrink-0 border-t xl:border-t-0 xl:border-l border-subtle p-4 space-y-3">
            <Skeleton className="h-5 w-44" />
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full rounded-md" />
            ))}
            <Skeleton variant="block" className="h-36" />
          </div>
        </div>
      </div>
    );
  }

  if (!ticket) {
    const errorMessage = directError || (apiError ? getApiErrorMessage(apiError) : null);
    return (
      <div className="space-y-3">
        {errorMessage && (
          <div className="bg-status-failed-bg border border-status-failed-border text-status-failed-text rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 text-[13px]">
            <span>{errorMessage}</span>
            <Button variant="secondary" size="sm" onClick={handleRetry}>
              Retry
            </Button>
          </div>
        )}
        <Card>
          <EmptyState
            icon={Inbox}
            title="Ticket not found"
            description="The requested ticket could not be loaded in the active workspace."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => navigate("/tickets")}
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to Tickets
                </Button>
                <Button variant="secondary" size="md" onClick={handleRetry}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            }
          />
        </Card>
      </div>
    );
  }

  const triageMeta = triageResultsByTicketId?.[ticket._id] || null;
  const statusMeta = STATUS_BADGE_MAP[ticket.status] || STATUS_BADGE_MAP.open;
  const priorityMeta =
    PRIORITY_BADGE_MAP[ticket.priority] || PRIORITY_BADGE_MAP.medium;

  return (
    <div className="space-y-3">
      <div className="bg-surface border border-subtle rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-subtle flex flex-wrap items-start justify-between gap-3">
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/tickets")}
                className="-ml-1.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Tickets
              </Button>
              <span className="text-subtle" aria-hidden="true">
                /
              </span>
              <span className="font-mono tabular-nums text-[12px] font-semibold px-2 py-0.5 rounded bg-inset border border-subtle text-primary">
                {ticket.ticketNumber}
              </span>
              <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
              <StatusBadge tone={priorityMeta.tone}>
                {priorityMeta.label}
              </StatusBadge>
              <span className="inline-flex items-center h-5 px-2 rounded border border-subtle bg-inset text-[11px] font-medium text-secondary capitalize">
                {ticket.category || "general"}
              </span>
            </div>

            <h1 className="text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-primary break-words">
              {ticket.subject}
            </h1>
          </div>

          <div className="flex flex-col items-start md:items-end text-left md:text-right gap-0.5 text-[11px] text-muted shrink-0">
            <span className="w-full text-left md:text-right">Thread ID</span>
            <span
              title={ticket.threadId || "No thread ID"}
              className="w-full font-mono tabular-nums text-secondary max-w-[280px] truncate text-left md:text-right"
            >
              {ticket.threadId || "—"}
            </span>
          </div>
        </div>

        <div className="flex flex-col xl:flex-row">
          <div className="flex-1 min-w-0 p-4 space-y-4">
            <CustomerIntakeCard ticket={ticket} />

            <HitlReviewCard
              ticket={ticket}
              membershipRole={membershipRole}
              resolveTicket={resolveTicket}
              triageMeta={triageMeta}
            />
          </div>

          <div className="w-full xl:w-[410px] shrink-0 border-t xl:border-t-0 xl:border-l border-subtle bg-surface">
            <TriagePipelinePanel
              ticket={ticket}
              triageMeta={triageMeta}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default TicketDetailView;
