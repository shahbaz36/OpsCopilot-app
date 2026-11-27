import Router from "express";
import * as wsController from "../controllers/workspace.controller";
import { requireTenant } from "../middleware/tenant";
import { requireRole } from "../middleware/rbac";
import docRouter from "../routes/document.routes";
import ticketRouter from "./ticket.routes";

const router = Router();

router.route("/").get(wsController.getAllWs).post(wsController.createWs);

router.route("/:workspaceId").get(requireTenant, wsController.getWs);

router
  .route("/:workspaceId/members")
  .get(
    requireTenant,
    requireRole(["owner", "admin"]),
    wsController.getAllMembers,
  )
  .post(requireTenant, requireRole(["owner", "admin"]), wsController.addMember);

router.use("/:workspaceId/docs", requireTenant, docRouter);
router.use("/:workspaceId/tickets", requireTenant, ticketRouter);

export default router;
