import { Router } from "express";
import * as idCardController from "../controllers/idCardController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { param } from "express-validator";
import { validate } from "../middleware/validate.js";
import { verificationLimiter } from "../middleware/rateLimiter.js";

const router = Router();

// Public route - verify ID card
router.get("/verify/:reference", verificationLimiter, idCardController.verifyIDCard);

// Protected routes
router.use(authenticate);

// Get my ID card
router.get("/my-card", idCardController.getMemberIDCard);

router.patch(
  "/:memberId/revoke",
  authorize(["admin", "super-admin"]),
  [param("memberId").isMongoId()],
  validate,
  idCardController.revokeIDCard
);
router.post(
  "/:memberId/reissue",
  authorize(["admin", "super-admin"]),
  [param("memberId").isMongoId()],
  validate,
  idCardController.reissueIDCard
);

// Generate ID card for a member (admin only)
router.get(
  "/:memberId/generate",
  authorize(["admin", "super-admin"]),
  idCardController.generateIDCard
);

// Download ID card
router.get("/:memberId/download", idCardController.downloadIDCard);

export default router;
