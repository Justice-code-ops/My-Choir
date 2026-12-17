import { Router } from "express";
import { param } from "express-validator";
import { getContentFile, listAvailableContent } from "../controllers/contentController.js";
import { optionalAuthenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

router.get("/:id/file", optionalAuthenticate, [param("id").isMongoId()], validate, getContentFile);
router.get("/", optionalAuthenticate, listAvailableContent);

export default router;
