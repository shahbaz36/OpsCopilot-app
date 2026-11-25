import Router from "express";
import * as wsController from "../controllers/workspace.controller";
import { requireTenant } from "../middleware/tenant";
import { requireRole } from "../middleware/rbac";

const router = Router();

router.route("/").post(wsController.createWs);

router
  .route("/:workspaceId/member")
  .post(requireTenant, requireRole(["owner", "admin"]), wsController.addMember);

export default router;
