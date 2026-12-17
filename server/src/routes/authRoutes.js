import { Router } from "express";
import * as authController from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import { body } from "express-validator";
import { validate } from "../middleware/validate.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { VOICE_PARTS } from "../constants/index.js";

const router = Router();

// Validation rules
const registerRules = [
  body("email").isEmail().normalizeEmail(),
  body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
  body("fullName")
    .custom((value, { req }) => Boolean(value?.trim() || (req.body.firstName?.trim() && req.body.lastName?.trim())))
    .withMessage("Full name is required"),
  body("phone").trim().notEmpty().withMessage("Phone is required"),
  body("gender").isIn(["Male", "Female", "Other", "Prefer not to say"]),
  body("voicePart").isIn(VOICE_PARTS),
  body("address").trim().notEmpty().withMessage("Location is required"),
  body("previousChoirExperience").optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
  body("instrument").optional({ checkFalsy: true }).trim().isLength({ max: 160 }),
  body("motivation").trim().notEmpty().isLength({ max: 1200 }),
  body("availability").trim().notEmpty().isLength({ max: 600 }),
  body("applicationConsent").custom((value) => value === true || value === "true").withMessage("Application consent is required")
];

const loginRules = [
  body("email").isEmail().normalizeEmail(),
  body("password").notEmpty()
];

// Public routes
router.post("/register", authLimiter, upload.fields([
  { name: "profilePicture", maxCount: 1 },
  { name: "auditionRecording", maxCount: 1 }
]), registerRules, validate, authController.register);
router.post("/login", authLimiter, loginRules, validate, authController.login);
router.post("/forgot-password", authLimiter, [body("email").isEmail()], validate, authController.forgotPassword);
router.post("/reset-password", authLimiter, [body("token").notEmpty(), body("password").isLength({ min: 8 })], validate, authController.resetPassword);

// Protected routes
router.get("/me", authenticate, authController.getCurrentUser);
router.post("/logout", authenticate, authController.logout);
router.put("/profile", authenticate, authController.updateProfile);

export default router;
