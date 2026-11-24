import mongoose from "mongoose";

const PolicyEvidenceSchema = new mongoose.Schema(
  {
    ref_tag: {
      type: String,
      default: "[Ref]",
    },
    file_name: {
      type: String,
      default: "Unknown",
    },
    page_number: {
      type: Number,
      default: null,
    },
    chunk_index: {
      type: Number,
      default: null,
    },
    snippet: {
      type: String,
      default: "",
    },
  },
  { _id: false },
);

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
    threadId: {
      type: String,
      default: null,
      index: true,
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
    extractedPlan: {
      type: String,
      default: null,
    },
    policyDetermination: {
      type: String,
      default: null,
    },
    policyReferences: [PolicyEvidenceSchema],
    draftResponse: {
      type: String,
      default: "",
    },
    finalResponse: {
      type: String,
      default: null,
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

TicketSchema.index({ workspaceId: 1, ticketNumber: 1 }, { unique: true });

export const Ticket = mongoose.model("Ticket", TicketSchema);
