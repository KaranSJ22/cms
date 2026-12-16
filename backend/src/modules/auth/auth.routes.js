import express from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  loginSchema,
  ssoLoginSchema,
  rfidLoginSchema,
  updateDefaultCanteenSchema,
  completeSsoRegistrationSchema,
  changePasswordSchema,
  resetPasswordSchema,
} from "./auth.validation.js";
import {
  login,
  ssoLogin,
  rfidLogin,
  updateDefaultCanteen,
  completeRegistration,
  changePasswordController,
  resetPasswordController,
} from "./auth.controller.js";

const router = express.Router();

// ------------------------------------------------------------
// Authentication & Session Routes
// Public: POST /login, /sso, /register, /rfid, /reset-password (validated via Zod)
// Protected: POST /change-password, PUT /default-canteen (requires authenticate)
// ------------------------------------------------------------
router.post("/login", validate(loginSchema), login);

router.post("/sso", validate(ssoLoginSchema), ssoLogin);
router.post("/register", validate(completeSsoRegistrationSchema), completeRegistration);

router.post("/rfid", validate(rfidLoginSchema), rfidLogin);
router.post("/change-password", authenticate, validate(changePasswordSchema), changePasswordController);
router.post("/reset-password", validate(resetPasswordSchema), resetPasswordController);
router.put("/default-canteen", authenticate, validate(updateDefaultCanteenSchema), updateDefaultCanteen);

export default router;