import { Router } from "express";
import { requireRole } from "../middleware/rbac";
import { aiActionRateLimiter } from "../middleware/rateLimit.js";
import * as ticketController from "../controllers/ticket.controller";

const router = Router({ mergeParams: true });

router
  .route("/")
  .get(ticketController.getAllTickets)
  .post(
    requireRole(["admin", "owner", "agent"]),
    aiActionRateLimiter,
    ticketController.createTicket,
  );

router.route("/:ticketId/").get(ticketController.getTicket);

router
  .route("/:ticketId/resolve")
  .post(
    requireRole(["admin", "owner", "agent"]),
    aiActionRateLimiter,
    ticketController.resolveTicket,
  );

export default router;
