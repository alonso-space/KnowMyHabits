import express from "express";
import accountController from "../controllers/accountController.ts";
import { requireAccount, requireLogin } from "../middlewares/auth.ts";
import { accountLimiter } from "../middlewares/rateLimit.ts";

const router = express.Router();

// Exportar y borrar siguen disponibles con la cuenta suspendida
router.get("/export", requireAccount, accountLimiter, accountController.exportData);
router.post("/import", requireLogin, accountLimiter, express.json({ limit: "20mb" }), accountController.importData);
router.put("/password", requireLogin, accountLimiter, accountController.changePassword);
router.delete("/", requireAccount, accountLimiter, accountController.remove);

export default router;
