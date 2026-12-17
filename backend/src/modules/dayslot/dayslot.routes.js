import express from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  authorizeAnyCanteenRole,
  authorizeCanteenRoles,
  getResourceCanteenId,
} from "../../middlewares/role.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  createDaySlotSchema,
  updateDaySlotSchema,
  daySlotIdSchema,
  listDaySlotsSchema,
} from "./dayslot.validation.js";

import {
  createDaySlotController,
  updateDaySlotController,
  getDaySlotsController,
  getDaySlotController,
} from "./dayslot.controller.js";

const router = express.Router();

// ------------------------------------------------------------
// Day Slot Management Routes (All require `authenticate`)
// - Read (GET /, GET /:id): CNTMGR, CNTAST, CNTSTF
// - Write (POST /, PUT /:id): CNTMGR, CNTAST
// ------------------------------------------------------------
router.get(
  "/",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST", "CNTSTF"),
  validate(listDaySlotsSchema),
  getDaySlotsController
);

router.get(
  "/:id",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST", "CNTSTF"),
  validate(daySlotIdSchema),
  getDaySlotController
);

const getCanteenFromDaySlot = async (req) => getResourceCanteenId("DAYSLOT", req.params.id);

router.post(
  "/",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST"),
  validate(createDaySlotSchema),
  authorizeCanteenRoles(["CNTMGR", "CNTAST"]),
  createDaySlotController
);

router.put(
  "/:id",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST"),
  validate(updateDaySlotSchema),
  authorizeCanteenRoles(["CNTMGR", "CNTAST"], getCanteenFromDaySlot),
  updateDaySlotController
);

export default router;
