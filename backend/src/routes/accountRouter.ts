import express from "express";
import accountController from "../controllers/accountController.ts";
import { requireLogin } from "../middlewares/auth.ts";
import { accountLimiter } from "../middlewares/rateLimit.ts";

const router = express.Router();

router.use(requireLogin);
router.get("/export", accountLimiter, accountController.exportData);
router.delete("/", accountLimiter, accountController.remove);

export default router;
