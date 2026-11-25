import Router from "express";
import * as wsController from "../controllers/workspace.controller";
import { requireTenant } from "../middleware/tenant";
import { requireRole } from "../middleware/rbac";
import docRouter from "../routes/document.routes";
import ticketRouter from "../routes/ticket.route";

const router = Router();

router.route("/").post(wsController.createWs);

router
  .route("/:workspaceId/member")
  .post(requireTenant, requireRole(["owner", "admin"]), wsController.addMember);

router.route("/:workspaceId/docs", requireTenant, docRouter);
router.route("/:workspaceId/tickets", requireTenant, ticketRouter);

export default router;
