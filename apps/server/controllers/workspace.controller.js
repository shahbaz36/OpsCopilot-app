import { WorkspaceMembership } from "../models/membership.model";
import { Workspace } from "../models/workspace.model";
import AppError from "../utils/AppError";
import catchAsync from "../utils/catchAsync";

export const createWs = catchAsync(async (req, res, next) => {
  const { name, slug } = req.body ?? {};

  if (!name || !slug)
    return next(
      new AppError("Please enter name and slug to create a workspace!", 400),
    );

  const sanitizedSlug = slug
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (!sanitizedSlug) {
    return next(
      new AppError(
        "Please provide a valid slug using letters and numbers",
        400,
      ),
    );
  }
  const userId = req.user._id;

  const ws = await Workspace.create({
    name: name.trim(),
    slug: sanitizedSlug,
    ownerId: userId,
  });
 
  let wsMem;
  try {
    wsMem = await WorkspaceMembership.create({
      workspaceId: ws._id,
      userId: userId,
      role: "owner",
    });
  } catch (err) {
    await Workspace.findByIdAndDelete(ws._id);
    throw err;
  }

  res.status(201).json({
    success: true,
    data: {
      workspace: ws,
      membership: wsMem,
    },
  });
});
