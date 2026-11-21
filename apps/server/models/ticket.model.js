import mongoose from "mongoose";

const TicketSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },
    ticketNumber: {
      type: String,
      required: true,
    },
    customerEmail: {
      type: String,
      default: "",
      index: true,
    },
    customerName: {
      type: String,
      default: "",
    },
    rawEmail: {
      type: String,
      required: true,
    },
    subject: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ["billing", "technical", "general", "account"],
      required: true,
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
      index: true,
    },
    status: {
      type: String,
      enum: ["open", "pending_review", "approved", "rejected", "closed"],
      default: "pending_review",
      index: true,
    },
    policyReferences: [
      {
        documentName: String,
        section: String,
        matchScore: Number,
      },
    ],
  },
  { timestamps: true },
);

TicketSchema.index({ workspaceId: 1, ticketNumber: 1 }, { unique: true });

export const Ticket = mongoose.model("Ticket", TicketSchema);
