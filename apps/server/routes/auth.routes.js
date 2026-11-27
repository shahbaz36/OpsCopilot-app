import Router from "express";
import * as authController from "../controllers/auth.controller";

const router = Router();

router.route("/me").get(authController.protect, authController.getMe);
router.route("/signup").post(authController.signUp);
router.route("/signin").post(authController.signIn);

router.route("/signout").post(authController.signOut); 

router.route("/refresh").post(authController.refresh);

export default router;
