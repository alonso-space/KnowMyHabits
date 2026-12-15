import express from "express";
import adminController from "../controllers/adminController.ts";
import { requireLogin, requireRole } from "../middlewares/auth.ts";
import { accountLimiter } from "../middlewares/rateLimit.ts";

const router = express.Router();

// El panel es del owner y los admins; qué puede hacer cada uno sobre cada usuario lo decide utils/permissions.ts
router.use(requireLogin, requireRole("owner", "admin"));
router.get("/users", adminController.listUsers);
router.post("/users", requireRole("owner"), adminController.createUser);
router.post("/users/:id_user/ban", adminController.banUser);
router.post("/users/:id_user/unban", adminController.unbanUser);
router.put("/users/:id_user/role", requireRole("owner"), adminController.setRole);
router.delete("/users/:id_user", accountLimiter, adminController.removeUser);

export default router;
