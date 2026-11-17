import mongoose from "mongoose";
import connectDb from "../config/db.js";
import { User } from "../models/user.model.js";
import { Workspace } from "../models/workspace.model.js";
import { WorkspaceMembership } from "../models/membership.model.js";

const TEST_ADMIN_ID = new mongoose.Types.ObjectId("66f100000000000000000001");
const TEST_WORKSPACE_ID = new mongoose.Types.ObjectId(
  "66f200000000000000000001",
);

async function seed() {
  try {
    console.log("Connection to mongoDB for seeding");
    await connectDb();

    console.log("Cleaning up previous test records...");
    await User.findByIdAndDelete(TEST_ADMIN_ID);
    await Workspace.findByIdAndDelete(TEST_WORKSPACE_ID);
    await WorkspaceMembership.deleteMany({
      workspaceId: TEST_WORKSPACE_ID,
      userId: TEST_ADMIN_ID,
    });

    console.log("Creating Test Admin User...");
    const user = await User.create({
      _id: TEST_ADMIN_ID,
      email: "admin@opscopilot.corp",
      fullName: "Alex Turner (Admin)",
      passwordHash: "seeded_dev_hash",
      isEmailVerified: true,
    });

    console.log("Creating Test Workspace...");
    const workspace = await Workspace.create({
      _id: TEST_WORKSPACE_ID,
      name: "Acme Corp Operations",
      slug: "acme-ops",
      ownerId: user._id,
      settings: {
        defaultAiModel: "gemini-3.5-flash-lite",
        retrievalThreshold: 0.6,
      },
    });

    console.log("Assigning Admin Membership...");
    await WorkspaceMembership.create({
      workspaceId: workspace._id,
      userId: user._id,
      role: "owner",
    });

    console.log("\n=======================================================");
    console.log(" Database Seeded Successfully!");
    console.log("=======================================================");
    console.log(`Workspace ID: ${workspace._id} (${workspace.name})`);
    console.log(`User ID:      ${user._id} (${user.email})`);
    console.log(`Role:         owner`);
    console.log("=======================================================\n");

  } catch (error) {
    console.error("Seeding failed:", error);
  } finally {
    await mongoose.disconnect();
    console.log("Disconnected from MongoDB.");
    process.exit(0);
  }
}


seed(); 