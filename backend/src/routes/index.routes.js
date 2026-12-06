import express from "express";

import authRoutes from "../modules/auth/auth.routes.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { authorizeSystemRoles } from "../middlewares/role.middleware.js";


import commonRoutes from "../modules/common/common.routes.js";
import identityRoutes from "../modules/identity/identity.routes.js";
import serviceRoutes from "../modules/service/service.routes.js";
import canteenRoutes from "../modules/canteen/canteen.routes.js";
import menuRoutes from "../modules/menu/menu.routes.js";
import pricingRoutes from "../modules/pricing/pricing.routes.js";
import daySlotRoutes from "../modules/dayslot/dayslot.routes.js";
import dayMenuRoutes from "../modules/daymenu/daymenu.routes.js";
import bookingRoutes from "../modules/booking/booking.routes.js";
import walletRoutes from "../modules/wallet/wallet.routes.js";
import menuTemplateRoutes from "../modules/menutemplates/menutemplate.routes.js";
import holidayRoutes from "../modules/holidays/holiday.routes.js";
import reportRoutes from "../modules/reports/report.routes.js";
import kioskRoutes from "../modules/kiosk/kiosk.routes.js";
import officialRoutes from "../modules/officialrequest/official.routes.js";
import walkinRoutes from "../modules/walkin/walkin.routes.js";
import chartsRoutes from "../modules/charts/charts.routes.js";

const router = express.Router();

router.use("/auth", authRoutes);
router.use("/common", commonRoutes);
router.use("/identity", identityRoutes);
router.use("/services", serviceRoutes);
router.use("/canteens", canteenRoutes);
router.use("/menu-items", menuRoutes);
router.use("/pricing", pricingRoutes);
router.use("/day-slots", daySlotRoutes);
router.use("/day-menus", dayMenuRoutes);
router.use("/bookings", bookingRoutes);
router.use("/wallets", walletRoutes);
router.use("/menu-templates", menuTemplateRoutes);
router.use("/holidays", holidayRoutes);
router.use("/reports", reportRoutes);
router.use("/kiosk", kioskRoutes);
router.use("/official-requests", officialRoutes);
router.use("/walkin", walkinRoutes);
router.use("/charts", chartsRoutes);

router.get("/me", authenticate, (req, res) => {
  return res.status(200).json({
    SUCCESS: true,
    MESSAGE: "Authenticated user details",
    DATA: req.user,
  });
});

router.get(
  "/admin/test",
  authenticate,
  authorizeSystemRoles("SYSADM"),
  (req, res) => {
    return res.status(200).json({
      SUCCESS: true,
      MESSAGE: "Admin access granted",
      DATA: req.user,
    });
  }
);



export default router;
