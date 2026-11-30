import { Mail } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/Card.jsx";

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/**
 * Displays extracted customer metadata and the raw inbound email payload for a ticket.
 */
export function CustomerIntakeCard({ ticket }) {
  if (!ticket) return null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Mail
            className="h-4 w-4 text-muted shrink-0"
            aria-hidden="true"
          />
          <CardTitle>Customer Intake</CardTitle>
        </div>
        {ticket.extractedPlan && (
          <span className="inline-flex items-center h-5 px-2 rounded border border-subtle bg-inset text-[11px] font-medium text-secondary">
            Plan: {ticket.extractedPlan}
          </span>
        )}
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-subtle text-[12px]">
          <div className="min-w-0">
            <div className="text-muted">Customer Name</div>
            <div className="mt-0.5 font-medium text-primary truncate">
              {ticket.customerName || "—"}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-muted">Customer Email</div>
            <div
              title={ticket.customerEmail || "—"}
              className="mt-0.5 font-mono text-[12px] text-primary break-words"
            >
              {ticket.customerEmail || "—"}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-muted">Extracted Plan</div>
            <div className="mt-0.5 font-medium text-primary">
              {ticket.extractedPlan || "Not detected"}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-muted">Created At</div>
            <div className="mt-0.5 font-mono tabular-nums text-[12px] text-primary">
              {formatDateTime(ticket.createdAt)}
            </div>
          </div>
        </div>

        <div>
          <div className="text-[12px] font-medium text-secondary mb-1.5">
            Raw Email Payload
          </div>
          <pre className="bg-inset border border-subtle rounded-md p-3 font-mono text-[12px] leading-[18px] text-primary whitespace-pre-wrap break-words overflow-x-auto max-h-[340px] overflow-y-auto">
            {ticket.rawEmail}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}
