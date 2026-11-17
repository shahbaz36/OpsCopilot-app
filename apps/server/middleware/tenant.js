import { WorkspaceMembership } from "../models/membership.model";
import catchAsync from "../utils/catchAsync";

export const requireTenant = catchAsync(async (req, res, next) => {
  const workspaceId = req.params.workspaceId || req.headers["x-workspace-id"];

  if (!workspaceId) {
    return res.status(400).json({
      success: false,
      error: "missing workspace context",
    });
  }

  const membership = await WorkspaceMembership.findOne({
    workspaceId,
    userId: req.user._id,
  });

  if (!membership) {
    return res.status(403).json({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "You are not a member of this workspace",
      },
    });
  }

  req.workspaceId = workspaceId;
  req.membership = membership; 
  next();
});
