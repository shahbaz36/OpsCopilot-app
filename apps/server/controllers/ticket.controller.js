import { Ticket } from "../models/ticket.model";
import { Workspace } from "../models/workspace.model";
import { aiEngineClient } from "../services/aiEngine.client";
import AppError from "../utils/AppError";
import catchAsync from "../utils/catchAsync";

export const createTicket = catchAsync(async (req, res, next) => {
  const { rawEmail, customerEmail, customerName } = req.body ?? {};

  if (typeof rawEmail !== "string" || !rawEmail.trim()) {
    return next(
      new AppError("All fields are required to create a ticket", 400),
    );
  }

  const workspace = await Workspace.findByIdAndUpdate(
    req.workspaceId,
    { $inc: { ticketSequence: 1 } },
    { new: true, select: "ticketSequence" },
  );

  if (!workspace) {
    return next(new AppError("Workspace not found", 404));
  }

  const ticketNumber = `T-${10000 + workspace.ticketSequence}`;

  const payload = {
    workspace_id: req.workspaceId.toString(),
    ticket_id: ticketNumber,
    raw_email: rawEmail,
    customer_name: customerName || null,
    customer_email: customerEmail || null,
  };

  let aiResult = null;
  const threadId = `thread_${req.workspaceId}_${ticketNumber}`;

  try {
    aiResult = await aiEngineClient.invokeTriage(payload);
  } catch (error) {
    console.error(
      `AI triage invocation failed for ticket ${ticketNumber}:`,
      error.message,
    );
  }

  const newTicket = await Ticket.create({
    workspaceId: req.workspaceId,
    ticketNumber: ticketNumber,
    threadId: aiResult?.thread_id || threadId,
    subject: aiResult?.issue_summary || "Support Inquiry",
    customerEmail:
      customerEmail || aiResult?.customer_email || "unknown@customer.com",
    customerName: customerName || aiResult?.customer_name || "",
    rawEmail: rawEmail,
    category: aiResult?.ticket_category || "general",
    priority: aiResult?.priority || "medium",
    status: aiResult ? "pending_review" : "open",
    extractedPlan: aiResult?.extracted_plan || null,
    policyDetermination: aiResult?.policy_determination || null,
    policyReferences: aiResult?.policy_evidence || [],
    draftResponse: aiResult?.draft_response || "",
  });

  res.status(200).json({
    success: true,
    data: {
      message: "ticket has been created",
      triage: aiResult,
      ticket: newTicket,
    },
  });
});

export const resolveTicket = catchAsync(async (req, res, next) => {
  const { ticketId } = req.params;
  const { action, editedResponse } = req.body ?? {};

  if (!ticketId || !action || !["approve", "reject"].includes(action))
    return next(
      new AppError(
        "Ticket id and action both are required to resolve a ticket",
        400,
      ),
    );

  const ticket = await Ticket.findOne({
    _id: ticketId,
    workspaceId: req.workspaceId,
  });

  if (!ticket)
    return next(new AppError("No ticket found in the current workspace", 404));

  if (ticket.status !== "pending_review")
    return next(new AppError(`Ticket is already ${ticket.status}`, 400));

  // Use saved threadId or fallback
  const threadId =
    ticket.threadId || `thread_${req.workspaceId}_${ticket.ticketNumber}`;

  const resumeResult = await aiEngineClient.resumeTriage({
    workspaceId: req.workspaceId.toString(),
    threadId,
    action: action,
    editedResponse: editedResponse || null,
    reviewerId: req.user._id.toString(),
  });

  // Save updated ticket to DB
  ticket.status = action === "reject" ? "rejected" : "approved";
  ticket.finalResponse =
    resumeResult?.final_response || editedResponse || ticket.draftResponse;
  ticket.reviewerId = req.user._id;
  ticket.reviewedAt = new Date();
  await ticket.save();

  res.status(200).json({
    success: true,
    data: {
      message: `Ticket successfully ${ticket.status}`,
      ticket,
      execution: resumeResult,
    },
  });
});

export const getAllTickets = catchAsync(async (req, res) => {
  const workspaceId = req.workspaceId;
  const tickets = await Ticket.find({ workspaceId: workspaceId }).sort({
    createdAt: -1,
  });

  return res.status(200).json({
    success: true,
    results: tickets.length,
    data: { tickets },
  });
});

export const getTicket = catchAsync(async (req, res, next) => {
  const { ticketId } = req.params;
  const ticket = await Ticket.findOne({
    _id: ticketId,
    workspaceId: req.workspaceId,
  });

  if (!ticket)
    return next(
      new AppError(`No ticket found with the given ID: ${ticketId}`, 404),
    );

  return res.status(200).json({
    success: true,
    data: { ticket },
  });
});
