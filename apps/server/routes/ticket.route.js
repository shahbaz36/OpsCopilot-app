import { Router } from "express";
import { requireRole } from "../middleware/rbac";
import * as ticketController from "../controllers/ticket.controller";

const router = Router({ mergeParams: true });

// Create Ticket: agent sign in to ws and create ticket with raw_email
router
  .route("/")
  .post(
    requireRole(["admin", "owner", "agent"]),
    ticketController.createTicket,
  );

router
  .route("/:ticketId/resolve")
  .post(
    requireRole(["admin", "owner", "agent"]),
    ticketController.resolveTicket,
  );

export default router;
