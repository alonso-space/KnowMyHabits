import express from "express";
import workoutsController from "../controllers/workoutsController.ts";
import { requireLogin } from "../middlewares/auth.ts";

const router = express.Router();

router.use(requireLogin);
router.post("/", workoutsController.create);
router.get("/", workoutsController.list);
router.get("/stats", workoutsController.stats);
router.get("/:id_workout", workoutsController.get);
router.put("/:id_workout", workoutsController.update);
router.delete("/:id_workout", workoutsController.remove);

export default router;
