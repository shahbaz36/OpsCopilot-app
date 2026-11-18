import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    fileName: {
      type: String,
      required: [true, "Original file name is required"],
      trim: true,
    },
    fileSize: {
      type: Number, // File size in bytes
      required: true,
    },
    fileHash: {
      type: String, // SHA-256 hash of the file content
      required: true,
      index: true,
    },
    mimeType: {
      type: String,
      default: "application/pdf",
    },
    storagePath: {
      type: String,
      required: [true, "Physical storage path or URL is required"],
      // e.g. "uploads/66f20001/Refund_Policy_2026.pdf"
    },
    status: {
      type: String,
      enum: ["uploaded", "processing", "indexed", "failed"],
      default: "uploaded",
      index: true,
    },
    chunkCount: {
      type: Number,
      default: 0,
    },
    errorReason: {
      type: String,
      default: null,
    },
    version: {
      type: Number,
      default: 1,
    },
  },
  {
    timestamps: true,
  },
);

// Compound index: List all indexed documents in a workspace
documentSchema.index({ workspaceId: 1, status: 1 });

export const Document = mongoose.model("Document", documentSchema);
