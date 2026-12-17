import express from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  authorizeAnyCanteenRole,
  authorizeSystemRoles,
} from "../../middlewares/role.middleware.js";
import {
  getActiveBookingController,
  getBookingController,
  getBookingsController,
  getKitchenPrepController,
  createBookingController,
  updateBookingItemsBatchController,
  addBookingItemController,
  updateBookingItemController,
  cancelBookingItemController,
  cancelBookingController,
  serveBookingController,
  noShowBookingController,
  runNoShowSweepController,
  toggleKioskController,
  scanRfidController,
  serveBookingItemController,
  resolveBookingController,
  createWeeklyBookingBatchController,
  getWeeklyPublishedMenuController,
  getBookingPrintReportController,
  getTodaySlotsController,
  getCurrentSlotController,
} from "./booking.controller.js";
import {
  getActiveBookingSchema,
  createBookingSchema,
  updateBookingItemsBatchSchema,
  addBookingItemSchema,
  updateBookingItemSchema,
  cancelBookingItemSchema,
  cancelBookingSchema,
  serveBookingSchema,
  serveBookingItemSchema,
  noShowBookingSchema,
  runNoShowSweepSchema,
  toggleKioskSchema,
  scanRfidSchema,
  getKitchenPrepSchema,
  createWeeklyBookingBatchSchema,
  getWeeklyPublishedMenuSchema,
  getBookingPrintReportSchema,
  getCounterSlotsSchema,
} from "./booking.validation.js";

const router = express.Router();

// ------------------------------------------------------------
// Booking & Serving Counter Routes (All routes require authenticate)
// - Consumer/Planner: weekly-menu, weekly-batch, active, CRUD, incremental items
// - Canteen Staff (CNTMGR/CNTSTF/CNTAST): kitchen-prep, print-report, today-slots,
//   current-slot, resolve, scan-rfid, serve
// - Manager/Staff Only (CNTMGR/CNTSTF): no-show, kiosk-toggle
// ------------------------------------------------------------

// Fetch weekly published menu (with base items, holidays & existing bookings)
router.get(
  "/weekly-menu",
  authenticate,
  validate(getWeeklyPublishedMenuSchema),
  getWeeklyPublishedMenuController
);

// Create weekly / 5-day booking batch
router.post(
  "/weekly-batch",
  authenticate,
  validate(createWeeklyBookingBatchSchema),
  createWeeklyBookingBatchController
);

// Fetch active booking for context
router.get(
  "/active",
  authenticate,
  validate(getActiveBookingSchema),
  getActiveBookingController
);

// Fetch booking endpoints
router.get("/", authenticate, getBookingsController);

router.get(
  "/kitchen-prep",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTSTF", "CNTAST"),
  validate(getKitchenPrepSchema),
  getKitchenPrepController
);

router.get(
  "/print-report",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST", "CNTSTF"),
  validate(getBookingPrintReportSchema),
  getBookingPrintReportController
);

// Counter slot discovery for PC serving terminal
router.get(
  "/today-slots",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST", "CNTSTF"),
  validate(getCounterSlotsSchema),
  getTodaySlotsController
);

router.get(
  "/current-slot",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST", "CNTSTF"),
  validate(getCounterSlotsSchema),
  getCurrentSlotController
);

// Resolve booking for serving counter lookup
router.get(
  "/resolve/:identifier",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST", "CNTSTF"),
  resolveBookingController
);

router.get("/:id", authenticate, getBookingController);

// Create a booking
router.post(
  "/",
  authenticate,
  validate(createBookingSchema),
  createBookingController
);

// Batch update/replace all items in an existing booking (atomic replace & wallet adjust)
router.put(
  "/:id/items",
  authenticate,
  validate(updateBookingItemsBatchSchema),
  updateBookingItemsBatchController
);

// Add an item to an existing booking (incremental)
router.post(
  "/:id/items",
  authenticate,
  validate(addBookingItemSchema),
  addBookingItemController
);

// Update a booking item quantity (incremental)
router.put(
  "/:id/items/:itemId",
  authenticate,
  validate(updateBookingItemSchema),
  updateBookingItemController
);

// Cancel an individual booking item (incremental soft-cancel)
router.patch(
  "/:id/items/:itemId/cancel",
  authenticate,
  validate(cancelBookingItemSchema),
  cancelBookingItemController
);

// Scan RFID at Kiosk
router.post(
  "/scan-rfid",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST", "CNTSTF"),
  validate(scanRfidSchema),
  scanRfidController
);

// Serve a specific booking item
router.patch(
  "/:id/items/:itemId/serve",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST", "CNTSTF"),
  validate(serveBookingItemSchema),
  serveBookingItemController
);

// Cancel a booking
router.patch(
  "/:id/cancel",
  authenticate,
  validate(cancelBookingSchema),
  cancelBookingController
);

// Serve an entire booking
router.patch(
  "/:id/serve",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTAST", "CNTSTF"),
  validate(serveBookingSchema),
  serveBookingController
);

// Mark booking as no-show
router.patch(
  "/:id/no-show",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTSTF"),
  validate(noShowBookingSchema),
  noShowBookingController
);

// Trigger end-of-day batch no-show sweep across all canteens (SYSADM only)
router.post(
  "/no-show-sweep",
  authenticate,
  authorizeSystemRoles("SYSADM"),
  validate(runNoShowSweepSchema),
  runNoShowSweepController
);

// Toggle Kiosk availability on a Day Menu
router.patch(
  "/kiosk-toggle/:dayMenuId",
  authenticate,
  authorizeAnyCanteenRole("CNTMGR", "CNTSTF"),
  validate(toggleKioskSchema),
  toggleKioskController
);

export default router;
