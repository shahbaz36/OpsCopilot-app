import { Ticket } from "../models/ticket.model";
import { aiEngineClient } from "../services/aiEngine.client";
import AppError from "../utils/AppError";
import catchAsync from "../utils/catchAsync";

export const createTicket = catchAsync(async (req, res, next) => {
  const { rawEmail, customerEmail, customerName } = req.body ?? {};

  if (!rawEmail) {
    return next(
      new AppError("All fields are required to create a ticket", 400),
    );
  }

  const ticketNumber = `T-${Date.now().toString().slice(-4)}`;

  const payload = {
    workspace_id: req.workspaceId,
    ticket_id: ticketNumber,
    raw_email: rawEmail,
    customer_name: customerName || null,
    customer_email: customerEmail || null,
  };

  const aiResult = await aiEngineClient.invokeTriage(payload);

  const newTicket = await Ticket.create({
    workspaceId: req.workspaceId,
    ticketNumber: ticketNumber,
    subject: aiResult.issue_summary || "Support Inquiry",
    customerEmail:
      customerEmail || aiResult.customer_email || "unknown@customer.com",
    customerName: customerName || aiResult.customer_name || "",
    rawEmail: rawEmail,
    category: aiResult.ticket_category,
    priority: aiResult.priority,
    status: "pending_review",
    policyReferences: aiResult.policy_evidence || [],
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
