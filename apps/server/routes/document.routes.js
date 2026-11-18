import Router from "express";
import { requireTenant } from "../middleware/tenant";
import { requireRole } from "../middleware/rbac";
import * as docController from "../controllers/document.controller.js";
import * as authController from "../controllers/auth.controller.js";
import { uploadPdf } from "../middleware/uploadDoc.js";
const router = Router();

router.use(authController.protect);

router.route("/testdocs").get(docController.getWorkspaceDocuments);

router
  .route("/workspaces/:workspaceId/doc")
  .post(
    requireTenant,
    requireRole(["owner", "admin"]),
    uploadPdf.single("document"), 
    docController.uploadDocument,
  );

export default router;
