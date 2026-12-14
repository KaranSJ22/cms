import express from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  assignUserRoleSchema,
  assignCanteenRoleSchema,
  removeCanteenRoleSchema,
  removeUserRoleSchema,
} from "./identity.validation.js";

import {
  getUsers,
  getRoles,
  getCustomers,
  assignUserRoleController,
  assignCanteenRoleController,
  removeCanteenRoleController,
  getCanteenRolesController,
  removeUserRoleController,
  getUserRolesSummaryController,
} from "./identity.controller.js";

const router = express.Router();

// ============================================================
// Identity & Role Administration Routes
// Guards: All endpoints require authenticated SYSADM role.
// ============================================================

router.get("/users", authenticate, authorizeRoles("SYSADM"), getUsers);

router.post(
  "/user-roles",
  authenticate,
  authorizeRoles("SYSADM"),
  validate(assignUserRoleSchema),
  assignUserRoleController
);

router.delete(
  "/user-roles",
  authenticate,
  authorizeRoles("SYSADM"),
  validate(removeUserRoleSchema),
  removeUserRoleController
);

router.get(
  "/users/:userId/roles",
  authenticate,
  authorizeRoles("SYSADM"),
  getUserRolesSummaryController
);

router.get("/roles", authenticate, authorizeRoles("SYSADM"), getRoles);

router.get("/customers", authenticate, authorizeRoles("SYSADM"), getCustomers);

router.post(
  "/canteen-roles",
  authenticate,
  authorizeRoles("SYSADM"),
  validate(assignCanteenRoleSchema),
  assignCanteenRoleController
);

router.delete(
  "/canteen-roles",
  authenticate,
  authorizeRoles("SYSADM"),
  validate(removeCanteenRoleSchema),
  removeCanteenRoleController
);

router.get(
  "/canteen-roles/:userId",
  authenticate,
  authorizeRoles("SYSADM"),
  getCanteenRolesController
);

export default router;