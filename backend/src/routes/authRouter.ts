import express from "express";
import authController from "../controllers/authController.ts";
import { loginLimiter, registerLimiter } from "../middlewares/rateLimit.ts";

const router = express.Router();

router.post("/login", loginLimiter, authController.login);
router.post("/register", registerLimiter, authController.register);
router.post("/logout", authController.logout);

export default router;
