import { WorkspaceMembership } from "../models/membership.model";
import { User } from "../models/user.model";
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

export const addMember = catchAsync(async (req, res, next) => {
  const { email, role } = req.body;

  if (!email || !role)
    return next(
      new AppError("Both email and role are required to add a member.", 400),
    );

  if (!["agent", "viewer", "admin"].includes(role))
    return next(
      new AppError("Not a valid role please select a valid role", 400),
    );

  if (role === "admin" && req.membership.role !== "owner") {
    return next(
      new AppError(
        "Only the workspace owner can promote members to admin.",
        403,
      ),
    );
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) return next(new AppError("User does not exist!", 404));

  const alreadyMember = await WorkspaceMembership.findOne({
    workspaceId: req.workspaceId,
    userId: user._id,
  });
  if (alreadyMember) {
    return next(
      new AppError("User is already a member of this workspace", 409),
    );
  }

  const userMem = await WorkspaceMembership.create({
    workspaceId: req.workspaceId,
    userId: user._id,
    role: role,
  });

  if (!userMem)
    return next(
      new AppError("Failed to add the member. Please try again!", 400),
    );

  res.status(201).json({
    status: "success",
    data: {
      membership: userMem,
      user: user,
    },
  });
});

export const getAllWs = catchAsync(async (req, res, next) => {
  const popMem = await WorkspaceMembership.find({
    userId: req.user._id,
  })
    .populate("workspaceId")
    .lean();

  const workspaces = popMem
    .filter((m) => m.workspaceId)
    .map((m) => ({
      ...m.workspaceId,
      role: m.role,
    }));

  res.status(200).json({
    success: true,
    results: workspaces.length,
    data: {
      workspaces,
    },
  });
});

export const getAllMembers = catchAsync(async (req, res, next) => {
  const memberships = await WorkspaceMembership.find({
    workspaceId: req.workspaceId,
  })
    .populate("userId", "fullName email avatarUrl")
    .lean();

  const members = memberships
    .filter((m) => m.userId)
    .map((m) => ({
      ...m.userId,
      role: m.role,
      joinedAt: m.createdAt,
    }));

  res.status(200).json({
    success: true,
    results: members.length,
    data: { members },
  });
});

export const getWs = catchAsync(async (req, res, next) => {
  const workspace = await Workspace.findById(req.workspaceId).lean();

  if (!workspace) {
    return next(new AppError("Workspace not found", 404));
  }

  res.status(200).json({
    success: true,
    data: {
      workspace: {
        ...workspace,
        role: req.membership.role,
      },
    },
  });
});
