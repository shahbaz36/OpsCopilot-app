import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Inbox, Plus, Search, X } from "lucide-react";
import { useApp } from "../context/appContext.js";
import { getApiErrorMessage } from "../api/index.js";
import { Button } from "../components/ui/Button.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { Input, Select } from "../components/ui/Input.jsx";
import { Pagination } from "../components/ui/Pagination.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import { NewTicketModal } from "../components/domain/tickets/NewTicketModal.jsx";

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

const POLICY_BADGE_MAP = {
  eligible: { tone: "resolved", label: "Eligible" },
  ineligible: { tone: "failed", label: "Ineligible" },
  escalation_required: { tone: "awaiting_approval", label: "Escalation" },
};

const EMPTY_LIST = [];

const PRIORITY_ORDER = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function getInitials(name, email) {
  const source = (name || "").trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }
  const fallback = (email || "?").trim();
  return fallback.slice(0, 2).toUpperCase();
}

function formatCreatedDate(value) {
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

function parseTicketNumericId(ticketNumber) {
  const match = String(ticketNumber || "").match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

/**
 * Dense operational ticket queue table with client-side search, filtering, sorting, and pagination.
 */
export function TicketsView() {
  const navigate = useNavigate();
  const {
    membershipRole,
    tickets = EMPTY_LIST,
    dataLoading,
    apiError,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [newTicketOpen, setNewTicketOpen] = useState(false);

  const isLoading = Boolean(dataLoading);
  const isEmpty = !isLoading && tickets.length === 0;
  const canCreateTicket =
    membershipRole === "owner" ||
    membershipRole === "admin" ||
    membershipRole === "agent";

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "all" ||
    priorityFilter !== "all" ||
    categoryFilter !== "all" ||
    sortBy !== "newest";

  const filteredTickets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = tickets.filter((ticket) => {
      if (statusFilter !== "all" && ticket.status !== statusFilter) {
        return false;
      }
      if (priorityFilter !== "all" && ticket.priority !== priorityFilter) {
        return false;
      }
      if (categoryFilter !== "all" && ticket.category !== categoryFilter) {
        return false;
      }
      if (!query) return true;

      const haystack = [
        ticket.ticketNumber,
        ticket.subject,
        ticket.customerName,
        ticket.customerEmail,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });

    return filtered.slice().sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (sortBy === "priority") {
        const diff =
          (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
        if (diff !== 0) return diff;
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      if (sortBy === "ticket_id") {
        return (
          parseTicketNumericId(b.ticketNumber) -
          parseTicketNumericId(a.ticketNumber)
        );
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [
    tickets,
    searchQuery,
    statusFilter,
    priorityFilter,
    categoryFilter,
    sortBy,
  ]);

  const totalCount = filteredTickets.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedTickets = filteredTickets.slice(
    startIndex,
    startIndex + pageSize,
  );

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setPriorityFilter("all");
    setCategoryFilter("all");
    setSortBy("newest");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[18px] leading-6 font-semibold tracking-[-0.015em] text-primary">
            Tickets
          </h1>
          <p className="mt-0.5 text-[13px] leading-[18px] text-muted">
            Operational support queue with LangGraph classification, policy compliance, and HITL status.
          </p>
        </div>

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
      </div>

      {apiError && !isLoading && (
        <div className="bg-status-failed-bg border border-status-failed-border text-status-failed-text rounded-lg px-3.5 py-2.5 text-[13px]">
          {getApiErrorMessage(apiError)}
        </div>
      )}

      <div className="bg-surface border border-subtle rounded-lg overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-subtle flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-full lg:w-[220px] xl:w-[245px]">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted"
              aria-hidden="true"
            />
            <Input
              type="text"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setPage(1);
              }}
              aria-label="Search tickets"
              placeholder="Search ID, subject, customer..."
              className="h-[32px] pl-8 pr-8 text-[12px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-5 w-5 inline-flex items-center justify-center rounded text-muted hover:text-primary hover:bg-hover cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Filter by status"
              wrapperClassName="w-auto! min-w-[122px]"
              className="h-[32px] text-[12px]"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="pending_review">Pending Review</option>
              <option value="open">Open</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="closed">Closed</option>
            </Select>

            <Select
              aria-label="Filter by priority"
              wrapperClassName="w-auto! min-w-[116px]"
              className="h-[32px] text-[12px]"
              value={priorityFilter}
              onChange={(event) => {
                setPriorityFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>

            <Select
              aria-label="Filter by category"
              wrapperClassName="w-auto! min-w-[122px]"
              className="h-[32px] text-[12px]"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Categories</option>
              <option value="billing">Billing</option>
              <option value="technical">Technical</option>
              <option value="account">Account</option>
              <option value="general">General</option>
            </Select>

            <Select
              aria-label="Sort tickets"
              wrapperClassName="w-auto! min-w-[132px]"
              className="h-[32px] text-[12px]"
              value={sortBy}
              onChange={(event) => {
                setSortBy(event.target.value);
                setPage(1);
              }}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="priority">Priority (urgent first)</option>
              <option value="ticket_id">Ticket ID (desc)</option>
            </Select>

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Reset
              </Button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="h-9 bg-inset border-b border-subtle text-[12px] font-medium text-muted">
                  <th className="px-2.5 font-medium">Ticket ID</th>
                  <th className="px-2.5 font-medium">Subject</th>
                  <th className="px-2.5 font-medium">Customer</th>
                  <th className="px-2.5 font-medium">Category</th>
                  <th className="px-2.5 font-medium">Priority</th>
                  <th className="px-2.5 font-medium">Policy</th>
                  <th className="px-2.5 font-medium">Status</th>
                  <th className="px-2.5 font-medium text-right">Created</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 7 }).map((_, index) => (
                  <tr key={index} className="h-11 border-b border-subtle last:border-b-0">
                    <td className="px-2.5">
                      <Skeleton className="h-3.5 w-12" />
                    </td>
                    <td className="px-2.5">
                      <Skeleton className="h-3.5 w-44" />
                    </td>
                    <td className="px-2.5">
                      <Skeleton className="h-3.5 w-24" />
                    </td>
                    <td className="px-2.5">
                      <Skeleton className="h-5 w-14 rounded" />
                    </td>
                    <td className="px-2.5">
                      <Skeleton className="h-5 w-14 rounded" />
                    </td>
                    <td className="px-2.5">
                      <Skeleton className="h-5 w-16 rounded" />
                    </td>
                    <td className="px-2.5">
                      <Skeleton className="h-5 w-20 rounded" />
                    </td>
                    <td className="px-2.5">
                      <Skeleton className="h-3.5 w-16 ml-auto" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : isEmpty ? (
          <EmptyState
            icon={Inbox}
            title="No tickets yet"
            description="Submit an inbound customer email to run classification, CRAG policy lookup, and human-in-the-loop review."
            action={
              canCreateTicket && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setNewTicketOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New Ticket
                </Button>
              )
            }
          />
        ) : totalCount === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching tickets"
            description="No tickets match your current search query or status filters."
            action={
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="h-9 bg-inset border-b border-subtle text-[12px] font-medium text-muted">
                  <th className="px-2.5 font-medium whitespace-nowrap">Ticket ID</th>
                  <th className="px-2.5 font-medium whitespace-nowrap">Subject</th>
                  <th className="px-2.5 font-medium whitespace-nowrap">Customer</th>
                  <th className="px-2.5 font-medium whitespace-nowrap">Category</th>
                  <th className="px-2.5 font-medium whitespace-nowrap">Priority</th>
                  <th className="px-2.5 font-medium whitespace-nowrap">Policy</th>
                  <th className="px-2.5 font-medium whitespace-nowrap">Status</th>
                  <th className="px-2.5 font-medium text-right whitespace-nowrap">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedTickets.map((ticket) => {
                  const statusMeta =
                    STATUS_BADGE_MAP[ticket.status] || STATUS_BADGE_MAP.open;
                  const priorityMeta =
                    PRIORITY_BADGE_MAP[ticket.priority] ||
                    PRIORITY_BADGE_MAP.medium;
                  const policyMeta = ticket.policyDetermination
                    ? POLICY_BADGE_MAP[ticket.policyDetermination]
                    : null;

                  return (
                    <tr
                      key={ticket._id}
                      onClick={() => navigate(`/tickets/${ticket._id}`)}
                      className="h-11 border-b border-subtle last:border-b-0 hover:bg-hover cursor-pointer transition-colors"
                    >
                      <td className="px-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            navigate(`/tickets/${ticket._id}`);
                          }}
                          className="font-mono tabular-nums text-[12px] font-medium text-primary hover:text-accent-text hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded"
                        >
                          {ticket.ticketNumber}
                        </button>
                      </td>

                      <td className="px-2.5 max-w-[195px]">
                        <div className="flex items-center gap-1.5 min-w-0 max-w-[185px]">
                          <span
                            title={ticket.subject}
                            className="text-[13px] font-medium text-primary truncate min-w-0 flex-1"
                          >
                            {ticket.subject}
                          </span>
                          {ticket.extractedPlan && (
                            <span className="inline-flex items-center h-5 px-1.5 rounded border border-subtle bg-inset text-[11px] font-medium text-secondary whitespace-nowrap shrink-0">
                              {ticket.extractedPlan}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-2.5 whitespace-nowrap">
                        <div
                          className="flex items-center gap-1.5 min-w-0 max-w-[120px]"
                          title={ticket.customerEmail || ticket.customerName}
                        >
                          <span className="h-5 w-5 rounded-full bg-inset border border-subtle text-[10px] font-medium text-secondary flex items-center justify-center shrink-0">
                            {getInitials(ticket.customerName, ticket.customerEmail)}
                          </span>
                          <span className="text-[13px] text-secondary truncate">
                            {ticket.customerName || ticket.customerEmail || "Unknown"}
                          </span>
                        </div>
                      </td>

                      <td className="px-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center h-5 px-2 rounded border border-subtle bg-inset text-[11px] font-medium text-secondary capitalize">
                          {ticket.category || "general"}
                        </span>
                      </td>

                      <td className="px-2.5 whitespace-nowrap">
                        <StatusBadge tone={priorityMeta.tone}>
                          {priorityMeta.label}
                        </StatusBadge>
                      </td>

                      <td className="px-2.5 whitespace-nowrap">
                        {policyMeta ? (
                          <StatusBadge tone={policyMeta.tone}>
                            {policyMeta.label}
                          </StatusBadge>
                        ) : (
                          <span className="text-[12px] text-muted">—</span>
                        )}
                      </td>

                      <td className="px-2.5 whitespace-nowrap">
                        <StatusBadge tone={statusMeta.tone}>
                          {statusMeta.label}
                        </StatusBadge>
                      </td>

                      <td className="px-2.5 text-right whitespace-nowrap font-mono tabular-nums text-[12px] text-muted">
                        {formatCreatedDate(ticket.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && totalCount > 0 && (
          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={totalCount}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            itemLabel="tickets"
          />
        )}
      </div>

      <NewTicketModal
        open={newTicketOpen}
        onClose={() => setNewTicketOpen(false)}
      />
    </div>
  );
}

export default TicketsView;
