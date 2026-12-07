import express from "express";
import sleepLogsController from "../controllers/sleepLogsController.ts";
import { requireLogin } from "../middlewares/auth.ts";

const router = express.Router();

router.use(requireLogin);
router.post("/", sleepLogsController.save);
router.get("/", sleepLogsController.list);
router.get("/stats", sleepLogsController.stats);
router.delete("/:id_sleep_log", sleepLogsController.remove);

export default router;
