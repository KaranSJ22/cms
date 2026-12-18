import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { requireKiosk } from "../../middlewares/kioskDevice.middleware.js";
import { requireKioskCustomerSession } from "../../middlewares/kioskCustomer.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  authorizeSystemRoles,
  authorizeAnyCanteenRole,
} from "../../middlewares/role.middleware.js";
import * as KioskController from "./kiosk.controller.js";
import * as validation from "./kiosk.validation.js";

const router = Router();

// ============================================================
// Kiosk Subsystem Routes
// Guards:
//   - /devices/*: authenticate + SYSADM system role
//   - /config, /system/health: IP-detected or open diagnostics
//   - /self-service/*, /scan-self: EMP_SELF_SERVICE registered kiosk
//   - /counter/*: STAFF_COUNTER registered kiosk (+ authenticate & CNTMGR/CNTAST/CNTSTF on serving/walk-in/cancel)
//   - /heartbeat, /canteens, /today-slots, /bootstrap-package, /sync-*: any registered kiosk
// ============================================================

const requireSelfServiceKiosk = requireKiosk(["EMP_SELF_SERVICE"]);
const requireStaffCounterKiosk = requireKiosk(["STAFF_COUNTER"]);
const requireAnyRegisteredKiosk = requireKiosk();
const authorizeCounterOperator = authorizeAnyCanteenRole("CNTMGR", "CNTAST", "CNTSTF");

// ------------------------------------------------------------
// 0. Hardware Kiosk Fleet Management (SYSADM only)
// ------------------------------------------------------------
router.get(
  "/devices",
  authenticate,
  authorizeSystemRoles("SYSADM"),
  validate(validation.listKioskDevicesSchema),
  KioskController.listKioskDevicesController
);

router.post(
  "/devices",
  authenticate,
  authorizeSystemRoles("SYSADM"),
  validate(validation.registerKioskDeviceSchema),
  KioskController.registerKioskDeviceController
);

router.get(
  "/devices/telemetry",
  authenticate,
  authorizeSystemRoles("SYSADM"),
  KioskController.getKioskFleetTelemetryController
);

router.get(
  "/devices/:id",
  authenticate,
  authorizeSystemRoles("SYSADM"),
  validate(validation.kioskIdParamSchema),
  KioskController.getKioskDeviceDetailsController
);

router.put(
  "/devices/:id/status",
  authenticate,
  authorizeSystemRoles("SYSADM"),
  validate(validation.updateKioskStatusSchema),
  KioskController.updateKioskDeviceStatusController
);

// ------------------------------------------------------------
// 1. Device Handshake & Telemetry
// ------------------------------------------------------------
// Handshake called on kiosk boot to identify terminal from IP (detectKiosk runs globally in app.js)
router.get("/config", KioskController.getKioskConfigController);

// Heartbeat ping from Raspberry Pi background service
router.post(
  "/heartbeat",
  requireAnyRegisteredKiosk,
  validate(validation.kioskHeartbeatSchema),
  KioskController.heartbeatController
);

// ------------------------------------------------------------
// 2. Employee Self-Service Kiosk (Lobby Terminal)
// ------------------------------------------------------------
// RFID scan / tap at kiosk
router.post(
  "/self-service/scan",
  requireSelfServiceKiosk,
  validate(validation.scanSelfServiceSchema),
  KioskController.scanSelfServiceController
);

router.post(
  "/self-service/password-login",
  requireSelfServiceKiosk,
  validate(validation.kioskPasswordLoginSchema),
  KioskController.passwordLoginSelfServiceController
);

// Fetch tomorrow's available meal services
router.get(
  "/self-service/services",
  requireSelfServiceKiosk,
  validate(validation.kioskNextDayServicesSchema),
  KioskController.getNextDayServicesController
);

// Fetch tomorrow's published kiosk menu
router.get(
  "/self-service/menu",
  requireSelfServiceKiosk,
  requireKioskCustomerSession,
  validate(validation.kioskNextDayMenuSchema),
  KioskController.getNextDayMenuController
);

// Create next-day pre-booking
router.post(
  "/self-service/book",
  requireSelfServiceKiosk,
  requireKioskCustomerSession,
  validate(validation.kioskBookSchema),
  KioskController.bookNextDayController
);

// Get booking details and items for editing
router.get(
  "/self-service/booking/:bookingId",
  requireSelfServiceKiosk,
  requireKioskCustomerSession,
  validate(validation.kioskBookingDetailsSchema),
  KioskController.getKioskBookingDetailsController
);

// Update active booking from kiosk
router.post(
  "/self-service/update-booking",
  requireSelfServiceKiosk,
  requireKioskCustomerSession,
  validate(validation.kioskUpdateBookingSchema),
  KioskController.updateKioskBookingController
);

// Cancel active booking from kiosk
router.post(
  "/self-service/cancel",
  requireSelfServiceKiosk,
  requireKioskCustomerSession,
  validate(validation.kioskCancelSchema),
  KioskController.cancelKioskBookingController
);

// Backwards compatibility alias for scan
router.post(
  "/scan-self",
  requireSelfServiceKiosk,
  validate(validation.scanSelfServiceSchema),
  KioskController.scanSelfServiceController
);

// ------------------------------------------------------------
// 3. Staff Counter Terminal Operations (/counter/*)
// ------------------------------------------------------------
// Get active or upcoming meal slot for serving counter
router.get(
  "/counter/current-slot",
  requireStaffCounterKiosk,
  KioskController.getCurrentSlotController
);

// Dedicated slot-aware booking resolution
router.get(
  "/counter/resolve/:identifier",
  requireStaffCounterKiosk,
  authenticate,
  authorizeCounterOperator,
  KioskController.resolveServingBookingController
);

// Mark booking served at kiosk with staff operator attribution
router.post(
  "/counter/serve",
  requireStaffCounterKiosk,
  authenticate,
  authorizeCounterOperator,
  validate(validation.counterServeSchema),
  KioskController.serveBookingController
);

// Cancel booking at serving counter with staff attribution & wallet refund
router.post(
  "/counter/cancel",
  requireStaffCounterKiosk,
  authenticate,
  authorizeCounterOperator,
  validate(validation.counterCancelSchema),
  KioskController.cancelCounterBookingController
);

// Staff Shift Login for Serving Counter
router.post(
  "/counter/login",
  requireStaffCounterKiosk,
  KioskController.counterLoginController
);

// Counter facility & slot discovery aliases
router.get("/counter/canteens", requireStaffCounterKiosk, KioskController.getActiveCanteensController);
router.get("/counter/today-slots", requireStaffCounterKiosk, KioskController.getTodaySlotsController);

// Surplus Walk-in dispensing
router.get(
  "/counter/walkin/customer",
  requireStaffCounterKiosk,
  authenticate,
  authorizeCounterOperator,
  KioskController.counterWalkinCustomerController
);
router.get(
  "/counter/walkin/menu",
  requireStaffCounterKiosk,
  authenticate,
  authorizeCounterOperator,
  KioskController.counterWalkinMenuController
);
router.post(
  "/counter/walkin/serve",
  requireStaffCounterKiosk,
  authenticate,
  authorizeCounterOperator,
  validate(validation.counterWalkinServeSchema),
  KioskController.counterWalkinServeController
);

// Diagnostics & Heartbeat
router.get("/system/health", (req, res) =>
  res.json({ SUCCESS: true, MESSAGE: "Central Backend Kiosk Subsystem Online" })
);

// Backwards-compatible aliases for legacy callers
router.get("/current-slot", requireStaffCounterKiosk, KioskController.getCurrentSlotController);
router.get(
  "/resolve/:identifier",
  requireStaffCounterKiosk,
  authenticate,
  authorizeCounterOperator,
  KioskController.resolveServingBookingController
);
router.post(
  "/serve",
  requireStaffCounterKiosk,
  authenticate,
  authorizeCounterOperator,
  validate(validation.counterServeSchema),
  KioskController.serveBookingController
);


// ------------------------------------------------------------
// 4. Canteen & Meal Slot Discovery
// ------------------------------------------------------------
// List all operational canteens for terminal selection
router.get(
  "/canteens",
  requireAnyRegisteredKiosk,
  KioskController.getActiveCanteensController
);

// List all scheduled meal slots for today at a canteen
router.get(
  "/today-slots",
  requireAnyRegisteredKiosk,
  KioskController.getTodaySlotsController
);

// ------------------------------------------------------------
// 5. Offline Edge Synchronization (Downlink & Uplink)
// ------------------------------------------------------------
// Master data bootstrap pull for offline kiosk local cache
router.get(
  "/bootstrap-package",
  requireAnyRegisteredKiosk,
  KioskController.bootstrapPackageController
);

// Ingest offline pre-bookings outbox batch
router.post(
  "/sync-offline",
  requireAnyRegisteredKiosk,
  validate(validation.syncOfflineSchema),
  KioskController.syncOfflineController
);

// Ingest offline counter serving events batch
router.post(
  "/sync-serving",
  requireAnyRegisteredKiosk,
  validate(validation.syncServingSchema),
  KioskController.syncServingEventsController
);

export default router;
