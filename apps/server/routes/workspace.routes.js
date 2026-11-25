import Router from "express";
import { protect } from "../controllers/auth.controller";
import * as wsController from "../controllers/workspace.controller";

const router = Router();

router.route("/").post(wsController.createWs);

export default router;
