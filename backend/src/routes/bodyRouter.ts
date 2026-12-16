import express from "express";
import bodyController from "../controllers/bodyController.ts";
import { requireLogin } from "../middlewares/auth.ts";

const router = express.Router();

router.use(requireLogin);
router.get("/", bodyController.summary);
router.put("/profile", bodyController.saveProfile);
router.put("/goal", bodyController.saveGoal);
router.delete("/goal", bodyController.removeGoal);
router.post("/weights", bodyController.saveWeight);
router.get("/weights/stats", bodyController.weightStats);
router.delete("/weights/:id_weight_log", bodyController.removeWeight);

export default router;
