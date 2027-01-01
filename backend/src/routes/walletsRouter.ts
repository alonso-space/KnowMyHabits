import express from "express";
import walletsController from "../controllers/walletsController.ts";
import { requireLogin } from "../middlewares/auth.ts";

const router = express.Router();

router.use(requireLogin);
router.get("/", walletsController.list);
router.post("/", walletsController.create);
router.get("/tags", walletsController.tags);
router.post("/tags", walletsController.createTag);
router.put("/tags/:id_tag", walletsController.updateTag);
router.delete("/tags/:id_tag", walletsController.removeTag);
router.delete("/:id_wallet", walletsController.remove);
router.get("/:id_wallet/transactions", walletsController.listTransactions);
router.post("/:id_wallet/transactions", walletsController.createTransaction);
router.delete("/:id_wallet/transactions/:id_transaction", walletsController.removeTransaction);

export default router;
