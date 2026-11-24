import Router from "express";
import * as authController from "../controllers/auth.controller";

const router = Router();

router.route("/signup").post(authController.signUp);

export default router;
