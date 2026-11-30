import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  RotateCcw,
  Send,
  XCircle,
} from "lucide-react";
import { getApiErrorMessage } from "../../../api/index.js";
import { Button } from "../../ui/Button.jsx";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/Card.jsx";
import { Textarea } from "../../ui/Input.jsx";
import { StatusBadge } from "../../ui/StatusBadge.jsx";

function formatTimestamp(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

/**
 * Human-in-the-loop review gate card for approving, editing, or rejecting paused LangGraph drafts.
 */
export function HitlReviewCard({
  ticket,
  membershipRole,
  resolveTicket,
  triageMeta = null,
}) {
  const initialDraft = ticket?.draftResponse || "";
  const ticketKey = ticket?._id || "";
  const draftKey = `${ticketKey}:${initialDraft}`;

  const [draftOverride, setDraftOverride] = useState({ key: null, text: "" });
  const [submittingAction, setSubmittingAction] = useState(null);
  const [feedbackState, setFeedbackState] = useState({ key: null, value: null });

  const editedResponse =
    draftOverride.key === draftKey ? draftOverride.text : initialDraft;
  const feedback =
    feedbackState.key === ticketKey ? feedbackState.value : null;

  if (!ticket) return null;

  const executionMeta =
    triageMeta?.execution ||
    (triageMeta?.execution_result ? triageMeta : null);
  const isViewer = membershipRole === "viewer";
  const canResolve = ticket.status === "pending_review";
  const isApprovedOrRejected =
    ticket.status === "approved" || ticket.status === "rejected";

  const handleAction = async (action) => {
    if (isViewer || !canResolve || submittingAction) return;
    setSubmittingAction(action);
    setFeedbackState({ key: ticketKey, value: null });

    try {
      const response = await resolveTicket(ticket._id, {
        action,
        editedResponse,
      });
      const updated = response?.data?.ticket || response?.ticket || null;
      const execution =
        response?.data?.execution || response?.execution || null;
      const resultStatus =
        updated?.status || (action === "approve" ? "approved" : "rejected");

      setFeedbackState({
        key: ticketKey,
        value: {
          tone: resultStatus === "approved" ? "resolved" : "failed",
          message:
            resultStatus === "approved"
              ? `Checkpoint resumed and response dispatched (${execution?.execution_result || "dispatched"}).`
              : "Ticket rejected at HITL review gate. Retained draft stored in finalResponse without dispatch.",
        },
      });
    } catch (err) {
      setFeedbackState({
        key: ticketKey,
        value: {
          tone: "failed",
          message: getApiErrorMessage(err),
        },
      });
    } finally {
      setSubmittingAction(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2 min-w-0">
          <CardTitle>Human-in-the-Loop Review</CardTitle>
          {canResolve && (
            <StatusBadge tone="awaiting_approval">Interrupt Active</StatusBadge>
          )}
          {ticket.status === "approved" && (
            <StatusBadge tone="resolved">Approved</StatusBadge>
          )}
          {ticket.status === "rejected" && (
            <StatusBadge tone="failed">Rejected</StatusBadge>
          )}
          {ticket.status === "open" && (
            <StatusBadge tone="running">Manual Triage</StatusBadge>
          )}
          {ticket.status === "closed" && (
            <StatusBadge tone="neutral">Closed</StatusBadge>
          )}
        </div>
        {ticket.threadId && (
          <span className="font-mono tabular-nums text-[11px] text-muted truncate max-w-[240px]">
            {ticket.threadId}
          </span>
        )}
      </CardHeader>

      <CardContent className="space-y-3.5">
        {feedback && (
          <div
            role="status"
            className={`rounded-md border px-3 py-2 text-[12px] leading-[17px] ${
              feedback.tone === "resolved"
                ? "bg-status-resolved-bg border-status-resolved-border text-status-resolved-text"
                : "bg-status-failed-bg border-status-failed-border text-status-failed-text"
            }`}
          >
            {feedback.message}
          </div>
        )}

        {canResolve ? (
          <>
            <div className="bg-status-awaiting-approval-bg border border-status-awaiting-approval-border text-status-awaiting-approval-text rounded-md px-3.5 py-2.5 flex items-start gap-2.5 text-[12px] leading-[17px]">
              <Clock className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-semibold">
                  Paused at LangGraph human_review_interrupt
                </div>
                <div className="mt-0.5 opacity-90">
                  Review and optionally edit the grounded draft response before resuming execution via POST /resolve.
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="hitl-draft-response"
                  className="text-[12px] font-medium text-secondary"
                >
                  Draft Customer Response
                </label>
                {!isViewer && editedResponse !== initialDraft && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDraftOverride({ key: null, text: "" })}
                    disabled={Boolean(submittingAction)}
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset to AI Draft
                  </Button>
                )}
              </div>

              <Textarea
                id="hitl-draft-response"
                rows={7}
                value={editedResponse}
                onChange={(event) =>
                  setDraftOverride({
                    key: draftKey,
                    text: event.target.value,
                  })
                }
                disabled={isViewer || Boolean(submittingAction)}
                readOnly={isViewer}
                className="text-[13px] leading-[19px]"
                placeholder="No draft generated..."
              />
            </div>

            {isViewer ? (
              <div className="bg-inset border border-subtle rounded-md px-3 py-2 flex items-center gap-2 text-[12px] text-muted">
                <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Read-only access ({membershipRole}): approving or rejecting tickets requires owner, admin, or agent role.
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-muted">
                  Approving dispatches the response and marks the ticket resolved.
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="danger"
                    size="md"
                    onClick={() => handleAction("reject")}
                    loading={submittingAction === "reject"}
                    disabled={Boolean(submittingAction) || !canResolve}
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Reject
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => handleAction("approve")}
                    loading={submittingAction === "approve"}
                    disabled={Boolean(submittingAction) || !canResolve}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Approve & Dispatch
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : isApprovedOrRejected ? (
          <>
            <div
              className={`rounded-md border px-3.5 py-2.5 flex items-start gap-2.5 text-[12px] leading-[17px] ${
                ticket.status === "approved"
                  ? "bg-status-resolved-bg border-status-resolved-border text-status-resolved-text"
                  : "bg-status-failed-bg border-status-failed-border text-status-failed-text"
              }`}
            >
              {ticket.status === "approved" ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="h-4 w-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div>
                <div className="font-semibold">
                  {ticket.status === "approved"
                    ? "Response Approved & Dispatched"
                    : "Draft Rejected at Review Gate"}
                </div>
                <div className="mt-0.5 opacity-90">
                  {ticket.status === "approved"
                    ? `Human operator resumed the checkpoint and finalized customer delivery${
                        executionMeta?.execution_result
                          ? ` (${executionMeta.execution_result})`
                          : ""
                      }.`
                    : "Operator rejected dispatch. The retained draft remains recorded in finalResponse without sending."}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="bg-inset border border-subtle rounded-md px-3 py-2">
                <div className="text-muted">Reviewer ID</div>
                <div className="mt-0.5 font-mono tabular-nums text-primary truncate">
                  {ticket.reviewerId || "—"}
                </div>
              </div>
              <div className="bg-inset border border-subtle rounded-md px-3 py-2">
                <div className="text-muted">Reviewed At</div>
                <div className="mt-0.5 font-mono tabular-nums text-primary">
                  {formatTimestamp(ticket.reviewedAt)}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[12px] font-medium text-secondary mb-1.5">
                {ticket.status === "rejected"
                  ? "Final Response (Retained Unapproved Draft)"
                  : "Final Dispatched Response"}
              </div>
              <div className="bg-inset border border-subtle rounded-md p-3 text-[13px] leading-[19px] text-primary whitespace-pre-wrap break-words">
                {ticket.finalResponse || ticket.draftResponse || "—"}
              </div>
            </div>
          </>
        ) : ticket.status === "open" ? (
          <div className="bg-status-neutral-bg border border-status-neutral-border text-status-neutral-text rounded-md px-3.5 py-3 flex items-start gap-2.5 text-[12px] leading-[18px]">
            <AlertTriangle
              className="h-4 w-4 shrink-0 mt-0.5 text-status-awaiting-approval-text"
              aria-hidden="true"
            />
            <div>
              <div className="font-semibold text-primary">
                Manual Triage Required (AI Fallback)
              </div>
              <div className="mt-0.5 text-secondary">
                This ticket was persisted with status <span className="font-mono text-primary">open</span> without an active LangGraph HITL interrupt. It requires manual operator follow-up and cannot be resolved via the <span className="font-mono text-primary">pending_review</span> HITL gate.
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="bg-status-neutral-bg border border-status-neutral-border text-status-neutral-text rounded-md px-3.5 py-2.5 text-[12px] leading-[17px]">
              Ticket is marked <span className="font-mono font-semibold text-primary">{ticket.status}</span>.
            </div>
            {(ticket.finalResponse || ticket.draftResponse) && (
              <div className="bg-inset border border-subtle rounded-md p-3 text-[13px] leading-[19px] text-primary whitespace-pre-wrap break-words">
                {ticket.finalResponse || ticket.draftResponse}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default HitlReviewCard;
