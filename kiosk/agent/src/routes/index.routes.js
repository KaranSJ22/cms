import { changeStaffPassword } from "../modules/serving/serving.service.js";
import { Router } from "express";
import kioskRoutes from "../modules/kiosk/kiosk.routes.js";
import bookingRoutes from "../modules/booking/booking.routes.js";
import servingRoutes from "../modules/serving/serving.routes.js";
import systemRoutes from "../modules/system/system.routes.js";

const router = Router();

// Match the central path so the kiosk also works with the direct API proxy.
router.post("/auth/change-password", async (req, res) => {
  await changeStaffPassword(req.headers.authorization, req.body);
  res.json({ SUCCESS: true, MESSAGE: "Password updated. Sign in again." });
});

// Domain Routes mounted under /api/kiosk
router.use("/kiosk", kioskRoutes);
router.use("/kiosk", bookingRoutes);
router.use("/kiosk/counter", servingRoutes);
router.use("/kiosk/system", systemRoutes);

export default router;
