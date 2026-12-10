import express from "express";
import foodsController from "../controllers/foodsController.ts";
import { requireLogin } from "../middlewares/auth.ts";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "../utils/images.ts";

const router = express.Router();

// Solo esta ruta lee el cuerpo como binario, y con tope: el resto de la API sigue limitada a 10 KB de JSON
const imageBody = express.raw({ type: IMAGE_TYPES, limit: MAX_IMAGE_BYTES });

router.use(requireLogin);
router.post("/", foodsController.create);
router.get("/", foodsController.list);
router.put("/:id_food", foodsController.update);
router.delete("/:id_food", foodsController.remove);
router.get("/:id_food/image", foodsController.getImage);
router.put("/:id_food/image", imageBody, foodsController.putImage);
router.delete("/:id_food/image", foodsController.removeImage);

export default router;
