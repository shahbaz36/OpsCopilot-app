import Router from "express";
import * as authController from "../controllers/auth.controller";

const router = Router();

router.route("/signup").post(authController.signUp);
router.route("/signin").post(authController.signIn);

export default router;
