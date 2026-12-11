import express from "express";
import mealsController from "../controllers/mealsController.ts";
import { requireLogin } from "../middlewares/auth.ts";

const router = express.Router();

router.use(requireLogin);
router.post("/", mealsController.create);
router.get("/", mealsController.list);
router.get("/stats", mealsController.stats);
router.put("/:id_meal", mealsController.update);
router.delete("/:id_meal", mealsController.remove);

export default router;
