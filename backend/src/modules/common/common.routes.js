import express from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";

import {
  getStatus,
  getCustomerTypes,
  getAutonos,
} from "./common.controller.js";

const router = express.Router();

// ------------------------------------------------------------
// Common Master Lookup Routes
// - GET /status, /customer-types: Authenticated users
// - GET /autonos: Authenticated SYSADM only
// ------------------------------------------------------------
router.get("/status", authenticate, getStatus);
router.get("/customer-types", authenticate, getCustomerTypes);
router.get("/autonos", authenticate, authorizeRoles("SYSADM"), getAutonos);

export default router;