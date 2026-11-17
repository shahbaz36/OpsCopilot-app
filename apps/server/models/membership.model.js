import mongoose from "mongoose";

const workspaceMembershipSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["owner", "admin", "agent", "viewer"],
      default: "agent",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate memberships for the same user in the same workspace
workspaceMembershipSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });

export const WorkspaceMembership = mongoose.model(
  "WorkspaceMembership",
  workspaceMembershipSchema
);