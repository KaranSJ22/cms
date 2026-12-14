import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as ChartsService from "./charts.service.js";

const createChartHandler = (chartKey, successMessage) =>
  asyncHandler(async (req, res) => {
    const query = req.validated?.query || req.query;
    const data = await ChartsService.fetchChartData(chartKey, query);
    return sendSuccess(res, data, successMessage);
  });

/** Retrieves daily booking trend chart data (`GET /api/charts/booking-trend`). */
export const getBookingTrend = createChartHandler(
  "bookingTrend",
  "Booking trend chart retrieved successfully"
);

/** Retrieves booking channel mix chart data (`GET /api/charts/channel-mix`). */
export const getChannelMix = createChartHandler(
  "channelMix",
  "Channel mix chart retrieved successfully"
);

/** Retrieves booking fulfillment funnel chart data (`GET /api/charts/fulfillment-funnel`). */
export const getFulfillmentFunnel = createChartHandler(
  "fulfillmentFunnel",
  "Fulfillment funnel chart retrieved successfully"
);

/** Retrieves customer type split chart data (`GET /api/charts/customer-type-split`). */
export const getCustomerTypeSplit = createChartHandler(
  "customerTypeSplit",
  "Customer type split chart retrieved successfully"
);

/** Retrieves wallet flow chart data (`GET /api/charts/wallet-flow`). */
export const getWalletFlow = createChartHandler(
  "walletFlow",
  "Wallet flow chart retrieved successfully"
);

/** Retrieves withdrawal status chart data (`GET /api/charts/withdrawal-status`). */
export const getWithdrawalStatus = createChartHandler(
  "withdrawalStatus",
  "Withdrawal status chart retrieved successfully"
);

/** Retrieves top-selling items chart data (`GET /api/charts/top-items`). */
export const getTopItems = createChartHandler(
  "topItems",
  "Top selling items chart retrieved successfully"
);

/** Retrieves service demand chart data (`GET /api/charts/service-demand`). */
export const getServiceDemand = createChartHandler(
  "serviceDemand",
  "Service demand chart retrieved successfully"
);

/** Retrieves peak serving hours chart data (`GET /api/charts/peak-hours`). */
export const getPeakHours = createChartHandler(
  "peakHours",
  "Peak serving hours chart retrieved successfully"
);

/** Retrieves capacity utilization chart data (`GET /api/charts/capacity-utilization`). */
export const getCapacityUtilization = createChartHandler(
  "capacityUtilization",
  "Capacity utilization chart retrieved successfully"
);

/** Retrieves official catering pipeline chart data (`GET /api/charts/official-pipeline`). */
export const getOfficialPipeline = createChartHandler(
  "officialPipeline",
  "Official catering pipeline chart retrieved successfully"
);

/** Retrieves kiosk usage chart data (`GET /api/charts/kiosk-usage`). */
export const getKioskUsage = createChartHandler(
  "kioskUsage",
  "Kiosk usage chart retrieved successfully"
);
