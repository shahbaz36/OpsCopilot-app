import Router from "express";
import { requireRole } from "../middleware/rbac";
import { aiActionRateLimiter } from "../middleware/rateLimit.js";
import * as docController from "../controllers/document.controller.js";
import { uploadPdf } from "../middleware/uploadDoc.js";

const router = Router({ mergeParams: true });

router
  .route("/")
  .get(docController.getWorkspaceDocuments)
  .post(
    requireRole(["owner", "admin"]),
    aiActionRateLimiter,
    uploadPdf.single("document"),
    docController.uploadDocument,
  );

export default router;
