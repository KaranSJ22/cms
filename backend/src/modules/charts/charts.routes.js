import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import * as ChartsController from "./charts.controller.js";
import { baseChartQuerySchema, topItemsQuerySchema } from "./charts.validation.js";

const router = Router();

// ------------------------------------------------------------
// Analytics & Dashboard Chart Routes
// Guard: All chart endpoints require `authenticate` + Zod query validation
// ------------------------------------------------------------
router.use(authenticate);

const CHART_ROUTES = [
  { path: "/booking-trend", schema: baseChartQuerySchema, handler: ChartsController.getBookingTrend },
  { path: "/channel-mix", schema: baseChartQuerySchema, handler: ChartsController.getChannelMix },
  { path: "/fulfillment-funnel", schema: baseChartQuerySchema, handler: ChartsController.getFulfillmentFunnel },
  { path: "/customer-type-split", schema: baseChartQuerySchema, handler: ChartsController.getCustomerTypeSplit },
  { path: "/wallet-flow", schema: baseChartQuerySchema, handler: ChartsController.getWalletFlow },
  { path: "/withdrawal-status", schema: baseChartQuerySchema, handler: ChartsController.getWithdrawalStatus },
  { path: "/top-items", schema: topItemsQuerySchema, handler: ChartsController.getTopItems },
  { path: "/service-demand", schema: baseChartQuerySchema, handler: ChartsController.getServiceDemand },
  { path: "/peak-hours", schema: baseChartQuerySchema, handler: ChartsController.getPeakHours },
  { path: "/capacity-utilization", schema: baseChartQuerySchema, handler: ChartsController.getCapacityUtilization },
  { path: "/official-pipeline", schema: baseChartQuerySchema, handler: ChartsController.getOfficialPipeline },
  { path: "/kiosk-usage", schema: baseChartQuerySchema, handler: ChartsController.getKioskUsage },
];

for (const { path, schema, handler } of CHART_ROUTES) {
  router.get(path, validate(schema), handler);
}

export default router;
