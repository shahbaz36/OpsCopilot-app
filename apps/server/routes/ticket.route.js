import { Router } from "express";
import { requireTenant } from "../middleware/tenant";
import { requireRole } from "../middleware/rbac";
import { protect } from "../controllers/auth.controller";
import * as ticketController from "../controllers/ticket.controller";

const router = Router();

router.use(protect);

// Create Ticket: agent sign in to ws and create ticket with raw_email
router
  .route("/workspaces/:workspaceId/tickets/")
  .post(
    requireTenant,
    requireRole(["admin", "owner", "agent"]),
    ticketController.createTicket,
  );

router
  .route("/workspaces/:workspaceId/tickets/:ticketId/resolve")
  .post(
    requireTenant,
    requireRole(["admin", "owner", "agent"]),
    ticketController.resolveTicket,
  );

export default router;
