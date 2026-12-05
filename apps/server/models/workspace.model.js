import mongoose from "mongoose";

const workspaceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Workspace name is required"],
    trim: true,
  },
  slug: {
    type: String,
    required: [true, "Workspace slug is required"],
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  settings: {
    defaultAiModel: {
      type: String,
      default: "gemini-3.5-flash-lite",
    },
    retrievalThreshold: {
      type: Number,
      default: 0.7,
    },
  },
  ticketSequence: {
    type: Number,
    default: 0,
    min: 0,
  },
});

export const Workspace = mongoose.model("Workspace", workspaceSchema);
