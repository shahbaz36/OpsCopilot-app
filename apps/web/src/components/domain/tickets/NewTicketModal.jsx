import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useApp } from "../../../context/appContext.js";
import { getApiErrorMessage } from "../../../api/index.js";
import { Button } from "../../ui/Button.jsx";
import { Input, Textarea } from "../../ui/Input.jsx";
import { Modal } from "../../ui/Modal.jsx";

const SAMPLE_RAW_EMAIL = [
  "From: Maya Lindstrom <ops-finance@northwind-cloud.io>",
  "Subject: Duplicate charge after 504 gateway timeout on Enterprise Annual renewal",
  "",
  "Hi Ops team,",
  "Our procurement system retried POST /v1/billing/renew after receiving an HTTP 504 Gateway Timeout at 09:14 UTC. Two identical $3,600.00 settlements appeared on invoice in_9K2pM4xL11 and in_9K2pM4xL99.",
  "",
  "Please confirm refund eligibility for the duplicate settlement under our Enterprise Annual SLA.",
].join("\n");

/**
 * Modal form for submitting a raw inbound customer email to POST /api/v1/ws/:workspaceId/tickets/.
 */
export function NewTicketModal({ open, onClose }) {
  const { createTicket } = useApp();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [rawEmail, setRawEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const resetForm = () => {
    setCustomerName("");
    setCustomerEmail("");
    setRawEmail("");
    setErrorMessage("");
  };

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onClose?.();
  };

  const handleFillSample = () => {
    setCustomerName("Maya Lindstrom");
    setCustomerEmail("ops-finance@northwind-cloud.io");
    setRawEmail(SAMPLE_RAW_EMAIL);
    setErrorMessage("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!rawEmail.trim()) {
      setErrorMessage("Raw email content is required to create and triage a ticket.");
      return;
    }

    setSubmitting(true);
    setErrorMessage("");

    try {
      const result = await createTicket({
        rawEmail: rawEmail.trim(),
        customerName: customerName.trim() || undefined,
        customerEmail: customerEmail.trim() || undefined,
      });

      const createdTicket =
        result?.data?.ticket ||
        result?.ticket ||
        (result && typeof result === "object" && result._id ? result : null);

      resetForm();
      onClose?.();

      if (createdTicket?._id) {
        navigate(`/tickets/${createdTicket._id}`);
      } else {
        navigate("/tickets");
      }
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      title="Submit Ticket for AI Triage"
      description="Creates a workspace ticket and executes the synchronous LangGraph triage pipeline (extract_and_classify -> evaluate_policy -> draft_response -> human_review_interrupt)."
      footer={
        <>
          <Button
            variant="secondary"
            size="md"
            onClick={handleClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="new-ticket-form"
            variant="primary"
            size="md"
            loading={submitting}
          >
            {submitting ? "Running Triage..." : "Create & Run Triage"}
          </Button>
        </>
      }
    >
      <form id="new-ticket-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="new-ticket-customer-name"
              className="block text-[12px] font-medium text-secondary mb-1.5"
            >
              Customer Name
            </label>
            <Input
              id="new-ticket-customer-name"
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              disabled={submitting}
              placeholder="Optional — extracted from email if omitted"
            />
          </div>

          <div>
            <label
              htmlFor="new-ticket-customer-email"
              className="block text-[12px] font-medium text-secondary mb-1.5"
            >
              Customer Email
            </label>
            <Input
              id="new-ticket-customer-email"
              type="email"
              value={customerEmail}
              onChange={(event) => setCustomerEmail(event.target.value)}
              disabled={submitting}
              placeholder="Optional — billing@customer.io"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="new-ticket-raw-email"
              className="block text-[12px] font-medium text-secondary"
            >
              Raw Email Payload <span className="text-status-failed-text">*</span>
            </label>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleFillSample}
              disabled={submitting}
            >
              Load Sample Email
            </Button>
          </div>
          <Textarea
            id="new-ticket-raw-email"
            rows={8}
            invalid={Boolean(errorMessage && !rawEmail.trim())}
            value={rawEmail}
            onChange={(event) => setRawEmail(event.target.value)}
            disabled={submitting}
            className="font-mono text-[12px]"
            placeholder={"From: Customer <ops@company.io>\nSubject: ...\n\nPaste raw inbound email, invoice IDs, or error traces..."}
          />
        </div>

        {submitting && (
          <div
            role="status"
            aria-live="polite"
            className="bg-status-running-bg border border-status-running-border text-status-running-text rounded-md px-3 py-2.5 flex items-start gap-2.5 text-[12px] leading-[17px]"
          >
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin mt-0.5"
              aria-hidden="true"
            />
            <div>
              <div className="font-medium">
                Executing synchronous triage workflow...
              </div>
              <div className="mt-0.5 opacity-90">
                Waiting for classification, CRAG policy grading, and draft generation before opening the ticket checkpoint.
              </div>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="bg-status-failed-bg border border-status-failed-border text-status-failed-text rounded-md px-3 py-2 text-[12px] leading-[17px]"
          >
            {errorMessage}
          </div>
        )}
      </form>
    </Modal>
  );
}

export default NewTicketModal;
