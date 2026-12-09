import express from "express";
import presetsController from "../controllers/presetsController.ts";
import { requireLogin } from "../middlewares/auth.ts";

const router = express.Router();

router.use(requireLogin);
router.post("/", presetsController.create);
router.get("/", presetsController.list);
router.post("/:id_meal_preset/apply", presetsController.apply);
router.delete("/:id_meal_preset", presetsController.remove);

export default router;
