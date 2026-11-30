import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Code2,
  FileText,
  GitBranch,
  SearchCheck,
} from "lucide-react";
import { StatusBadge } from "../../ui/StatusBadge.jsx";

const NODE_STATUS_MAP = {
  resolved: { tone: "resolved", label: "Completed" },
  awaiting_approval: { tone: "awaiting_approval", label: "Interrupt" },
  failed: { tone: "failed", label: "Failed" },
  pending: { tone: "neutral", label: "Pending" },
};

const POLICY_BADGE_MAP = {
  eligible: { tone: "resolved", label: "Eligible" },
  ineligible: { tone: "failed", label: "Ineligible" },
  escalation_required: { tone: "awaiting_approval", label: "Escalation Required" },
};

const TRIAGE_STATUS_MAP = {
  paused_for_review: { tone: "awaiting_approval", label: "Paused for Review" },
  completed: { tone: "resolved", label: "Completed" },
  rejected: { tone: "failed", label: "Rejected" },
  failed: { tone: "failed", label: "Manual / Open" },
};

function buildPipelineNodes(ticket, triagePayload, executionPayload) {
  if (!ticket) return [];

  const policyRefs = Array.isArray(ticket.policyReferences)
    ? ticket.policyReferences
    : Array.isArray(triagePayload?.policy_evidence)
      ? triagePayload.policy_evidence
      : [];

  const isFallbackOpen =
    ticket.status === "open" &&
    !ticket.policyDetermination &&
    !ticket.draftResponse &&
    !triagePayload;

  if (isFallbackOpen) {
    return [
      {
        id: "extract_and_classify",
        label: "extract_and_classify",
        status: "failed",
        summary: "AI triage did not complete; fallback metadata saved",
        snapshot: {
          ticket_category: ticket.category,
          priority: ticket.priority,
          extracted_plan: ticket.extractedPlan ?? null,
          issue_summary: ticket.subject,
        },
      },
      {
        id: "evaluate_policy",
        label: "evaluate_policy",
        status: "failed",
        summary: "Policy evaluation did not complete; ticket persisted with status='open'",
        snapshot: {
          policy_determination: null,
          policy_evidence_count: 0,
        },
      },
      {
        id: "draft_response",
        label: "draft_response",
        status: "pending",
        summary: "Skipped during AI triage fallback",
        snapshot: null,
      },
      {
        id: "human_review_interrupt",
        label: "human_review_interrupt",
        status: "pending",
        summary: "No checkpoint interrupt active",
        snapshot: null,
      },
      {
        id: "finalize_action",
        label: "finalize_action",
        status: "pending",
        summary: "Manual operator triage required",
        snapshot: null,
      },
    ];
  }

  const isPendingReview = ticket.status === "pending_review";
  const isRejected = ticket.status === "rejected";
  const isResolved =
    ticket.status === "approved" || ticket.status === "closed";

  return [
    {
      id: "extract_and_classify",
      label: "extract_and_classify",
      status: "resolved",
      summary: `Classified ${ticket.category} / ${ticket.priority}${
        ticket.extractedPlan ? ` (${ticket.extractedPlan})` : ""
      }`,
      snapshot: {
        ticket_category: triagePayload?.ticket_category || ticket.category,
        priority: triagePayload?.priority || ticket.priority,
        extracted_plan:
          triagePayload?.extracted_plan ?? ticket.extractedPlan ?? null,
        issue_summary: triagePayload?.issue_summary || ticket.subject,
      },
    },
    {
      id: "evaluate_policy",
      label: "evaluate_policy",
      status: "resolved",
      summary: `Policy determination: ${
        ticket.policyDetermination ||
        triagePayload?.policy_determination ||
        "unknown"
      } (${policyRefs.length} citation${policyRefs.length === 1 ? "" : "s"})`,
      snapshot: {
        policy_determination:
          ticket.policyDetermination ??
          triagePayload?.policy_determination ??
          null,
        policy_evidence_count: policyRefs.length,
      },
    },
    {
      id: "draft_response",
      label: "draft_response",
      status: ticket.draftResponse ? "resolved" : "pending",
      summary: ticket.draftResponse
        ? `Generated draft (${ticket.draftResponse.length} chars)`
        : "No draft stored",
      snapshot: ticket.draftResponse
        ? { draft_length_chars: ticket.draftResponse.length }
        : null,
    },
    {
      id: "human_review_interrupt",
      label: "human_review_interrupt",
      status: isPendingReview ? "awaiting_approval" : "resolved",
      summary: isPendingReview
        ? "Paused via LangGraph interrupt() awaiting operator Approve / Reject"
        : `Resumed with action: ${isRejected ? "reject" : "approve"}`,
      snapshot: {
        thread_id: ticket.threadId || executionPayload?.thread_id || null,
        ...(isPendingReview
          ? {
              status: triagePayload?.status || "paused_for_review",
              allowed_actions: ["approve", "reject"],
            }
          : {
              reviewer_id: ticket.reviewerId || null,
              reviewed_at: ticket.reviewedAt || null,
            }),
      },
    },
    {
      id: "finalize_action",
      label: "finalize_action",
      status: isPendingReview
        ? "pending"
        : isRejected
          ? "failed"
          : isResolved
            ? "resolved"
            : "pending",
      summary: isPendingReview
        ? "Blocked until human_review_interrupt resumes"
        : isRejected
          ? `execution_result: ${executionPayload?.execution_result || "rejected"} (draft retained)`
          : `execution_result: ${executionPayload?.execution_result || "dispatched"}`,
      snapshot: isPendingReview
        ? null
        : {
            status: executionPayload?.status || ticket.status,
            execution_result:
              executionPayload?.execution_result ||
              (isRejected ? "rejected" : "dispatched"),
            final_response:
              executionPayload?.final_response ?? ticket.finalResponse ?? null,
          },
    },
  ];
}

/**
 * Right-hand LangGraph triage_graph stepper, policy citations, and raw JSON inspector backed by real ticket data.
 */
export function TriagePipelinePanel({ ticket, triageMeta = null }) {
  const triagePayload = useMemo(() => {
    if (!triageMeta) return null;
    if (triageMeta.triage !== undefined) return triageMeta.triage;
    if (
      triageMeta.issue_summary ||
      triageMeta.policy_determination ||
      triageMeta.thread_id
    ) {
      return triageMeta;
    }
    return null;
  }, [triageMeta]);

  const executionPayload = useMemo(() => {
    if (!triageMeta) return null;
    if (triageMeta.execution) return triageMeta.execution;
    if (triageMeta.execution_result) return triageMeta;
    return null;
  }, [triageMeta]);

  const nodes = useMemo(
    () => buildPipelineNodes(ticket, triagePayload, executionPayload),
    [ticket, triagePayload, executionPayload],
  );

  const contextKey = `${ticket?._id || ""}:${ticket?.status || ""}`;
  const [toggleState, setToggleState] = useState({
    contextKey: "",
    overrides: {},
  });
  const [rawJsonOpen, setRawJsonOpen] = useState(false);

  const overrides =
    toggleState.contextKey === contextKey ? toggleState.overrides : {};

  const toggleNode = (nodeId, currentOpen) => {
    setToggleState((prev) => {
      const base = prev.contextKey === contextKey ? prev.overrides : {};
      return {
        contextKey,
        overrides: {
          ...base,
          [nodeId]: !currentOpen,
        },
      };
    });
  };

  const triageHeaderStatus =
    ticket?.status === "pending_review"
      ? TRIAGE_STATUS_MAP.paused_for_review
      : ticket?.status === "approved" || ticket?.status === "closed"
        ? TRIAGE_STATUS_MAP.completed
        : ticket?.status === "rejected"
          ? TRIAGE_STATUS_MAP.rejected
          : TRIAGE_STATUS_MAP.failed;

  const policyBadge = ticket?.policyDetermination
    ? POLICY_BADGE_MAP[ticket.policyDetermination]
    : null;

  const policyRefs = Array.isArray(ticket?.policyReferences) &&
    ticket.policyReferences.length > 0
    ? ticket.policyReferences
    : Array.isArray(triagePayload?.policy_evidence)
      ? triagePayload.policy_evidence
      : [];

  const isFallbackOpen =
    ticket?.status === "open" &&
    !ticket?.policyDetermination &&
    !ticket?.draftResponse &&
    !triagePayload;

  const rawPayload = {
    ticket,
    ...(triageMeta ? { triageMeta } : {}),
  };

  return (
    <aside
      aria-label="LangGraph Triage Pipeline Inspector"
      className="flex flex-col divide-y divide-subtle"
    >
      <div className="px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <GitBranch
            className="h-4 w-4 text-muted shrink-0"
            aria-hidden="true"
          />
          <h2 className="text-[14px] leading-5 font-semibold tracking-[-0.01em] text-primary truncate">
            triage_graph Inspector
          </h2>
        </div>
        <StatusBadge tone={triageHeaderStatus.tone}>
          {triageHeaderStatus.label}
        </StatusBadge>
      </div>

      {isFallbackOpen && (
        <div className="px-4 py-3">
          <div className="bg-status-neutral-bg border border-status-neutral-border text-status-neutral-text rounded-md px-3 py-2.5 text-[12px] leading-[17px]">
            <div className="font-semibold text-primary">AI Triage Fallback</div>
            <div className="mt-0.5 text-secondary">
              This ticket is saved in <span className="font-mono text-primary">open</span> status without a policy determination or interrupt checkpoint.
            </div>
          </div>
        </div>
      )}

      <div className="p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.05em] text-muted">
            LangGraph Execution Nodes
          </span>
          <span className="font-mono tabular-nums text-[11px] text-muted">
            5 nodes
          </span>
        </div>

        <div className="space-y-1.5">
          {nodes.map((node, index) => {
            const meta = NODE_STATUS_MAP[node.status] || NODE_STATUS_MAP.pending;
            const defaultOpen =
              node.status === "awaiting_approval" || node.status === "failed";
            const isOpen = Object.prototype.hasOwnProperty.call(
              overrides,
              node.id,
            )
              ? overrides[node.id]
              : defaultOpen;

            return (
              <div
                key={node.id}
                className="border border-subtle rounded-md bg-canvas overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleNode(node.id, isOpen)}
                  aria-expanded={isOpen}
                  className="w-full min-h-[38px] px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isOpen ? (
                      <ChevronDown
                        className="h-3.5 w-3.5 text-muted shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronRight
                        className="h-3.5 w-3.5 text-muted shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="font-mono tabular-nums text-[11px] text-muted shrink-0">
                      {index + 1}.
                    </span>
                    <span className="font-mono text-[12px] font-medium text-primary truncate">
                      {node.label}
                    </span>
                  </div>

                  <StatusBadge tone={meta.tone} className="shrink-0">
                    {meta.label}
                  </StatusBadge>
                </button>

                {isOpen && (
                  <div className="px-3 py-2.5 border-t border-subtle bg-surface space-y-2">
                    {node.summary && (
                      <p className="text-[12px] leading-[17px] text-secondary">
                        {node.summary}
                      </p>
                    )}
                    {node.snapshot ? (
                      <pre className="bg-inset border border-subtle rounded p-2.5 font-mono text-[11px] leading-4 text-primary overflow-x-auto whitespace-pre-wrap break-words">
                        {JSON.stringify(node.snapshot, null, 2)}
                      </pre>
                    ) : (
                      <div className="text-[11px] text-muted italic">
                        No node state snapshot recorded yet.
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <SearchCheck
              className="h-3.5 w-3.5 text-muted shrink-0"
              aria-hidden="true"
            />
            <span className="text-[11px] font-medium uppercase tracking-[0.05em] text-muted">
              Policy Determination
            </span>
          </div>
          {policyBadge ? (
            <StatusBadge tone={policyBadge.tone}>
              {policyBadge.label}
            </StatusBadge>
          ) : (
            <span className="text-[12px] text-muted">—</span>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span className="flex items-center gap-1.5 font-medium uppercase tracking-[0.05em]">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Policy Citations
            </span>
            <span className="font-mono tabular-nums">{policyRefs.length}</span>
          </div>

          {policyRefs.length === 0 ? (
            <div className="bg-canvas border border-subtle rounded-md px-3 py-2.5 text-[12px] text-muted">
              No grounded policy references attached to this ticket.
            </div>
          ) : (
            <div className="space-y-2 min-w-0">
              {policyRefs.map((ref, index) => (
                <div
                  key={`${ref.ref_tag}-${ref.chunk_index}-${index}`}
                  className="bg-canvas border border-subtle rounded-md p-2.5 space-y-1.5 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-accent-subtle border border-accent-border text-accent-text shrink-0">
                        {ref.ref_tag || `[Ref-${index + 1}]`}
                      </span>
                      <span
                        title={ref.file_name}
                        className="font-mono text-[11px] font-medium text-primary truncate"
                      >
                        {ref.file_name}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-muted shrink-0">
                      p.{ref.page_number ?? "—"} · chunk #{ref.chunk_index ?? "—"}
                    </span>
                  </div>
                  {ref.snippet && (
                    <p className="text-[12px] leading-[17px] text-secondary break-words">
                      {ref.snippet}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={() => setRawJsonOpen((prev) => !prev)}
          aria-expanded={rawJsonOpen}
          className="w-full px-3 py-2 rounded-md border border-subtle bg-canvas hover:bg-hover flex items-center justify-between gap-2 text-[12px] font-medium text-secondary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <span className="flex items-center gap-2">
            <Code2 className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            Raw Ticket &amp; Triage JSON
          </span>
          {rawJsonOpen ? (
            <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
          )}
        </button>

        {rawJsonOpen && (
          <pre className="mt-2 bg-inset border border-subtle rounded-md p-3 font-mono text-[11px] leading-4 text-primary overflow-x-auto max-h-[320px] overflow-y-auto whitespace-pre-wrap break-words">
            {JSON.stringify(rawPayload, null, 2)}
          </pre>
        )}
      </div>
    </aside>
  );
}

export default TriagePipelinePanel;
