import express from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { loginSchema, ssoLoginSchema, rfidLoginSchema, updateDefaultCanteenSchema } from "./auth.validation.js";
import { login, ssoLogin, rfidLogin, updateDefaultCanteen } from "./auth.controller.js";

const router = express.Router();

// ------------------------------------------------------------
// Authentication & Session Routes
// Public: POST /login, /sso, /rfid (validated via Zod)
// Protected: PUT /default-canteen (requires authenticate)
// ------------------------------------------------------------
router.post("/login", validate(loginSchema), login);

router.post("/sso", validate(ssoLoginSchema), ssoLogin);

router.post("/rfid", validate(rfidLoginSchema), rfidLogin);
router.put("/default-canteen", authenticate, validate(updateDefaultCanteenSchema), updateDefaultCanteen);

export default router;