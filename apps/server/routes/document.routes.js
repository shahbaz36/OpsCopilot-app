import Router from "express";
import { requireRole } from "../middleware/rbac";
import * as docController from "../controllers/document.controller.js";
import { uploadPdf } from "../middleware/uploadDoc.js";

const router = Router({ mergeParams: true });

router
  .route("/")
  .get(docController.getWorkspaceDocuments)
  .post(
    requireRole(["owner", "admin"]),
    uploadPdf.single("document"),
    docController.uploadDocument,
  );

export default router;
