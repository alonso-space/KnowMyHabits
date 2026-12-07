import express from "express";
import streaksController from "../controllers/streaksController.ts";
import { requireLogin } from "../middlewares/auth.ts";

const router = express.Router();

router.use(requireLogin);
router.get("/", streaksController.list);
router.post("/", streaksController.create);
router.put("/:id_streak", streaksController.update);
router.post("/:id_streak/light", streaksController.light);
router.post("/:id_streak/extinguish", streaksController.extinguish);
router.delete("/:id_streak", streaksController.remove);

export default router;
