import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import * as KioskController from "./kiosk.controller.js";
import * as validation from "./kiosk.validation.js";
import { requireCustomerSession } from "./customerSession.js";
import { consumeTrustedRfidTap } from "../system/rfidTapRegistry.js";
import { UnauthorizedError } from "../../common/errors/appError.js";

const router = Router();

// Employee self-service authentication paths
router.post(
  "/self-service/scan",
  (req, res, next) => {
    const uid = req.body?.RFIDUID;
    if (!consumeTrustedRfidTap(uid)) return next(new UnauthorizedError("Tap your RFID card on the kiosk reader to sign in."));
    next();
  },
  validate(validation.scanSelfServiceSchema),
  KioskController.scanSelfServiceController
);
router.post(
  "/self-service/password-login",
  validate(validation.passwordLoginSchema),
  KioskController.passwordLoginController
);
router.post("/self-service/logout", requireCustomerSession, KioskController.logoutSelfServiceController);

// Tomorrow's available services
router.get(
  "/self-service/services",
  validate(validation.nextDayServicesSchema),
  KioskController.getNextDayServicesController
);

// Tomorrow's kiosk-enabled menu
router.get(
  "/self-service/menu",
  requireCustomerSession,
  validate(validation.nextDayMenuSchema),
  KioskController.getNextDayMenuController
);

export default router;
