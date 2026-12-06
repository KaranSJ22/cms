import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as ChartsService from "./charts.service.js";

const createChartHandler = (chartKey, successMessage) =>
  asyncHandler(async (req, res) => {
    const query = req.validated?.query || req.query;
    const data = await ChartsService.fetchChartData(chartKey, query);
    return sendSuccess(res, data, successMessage);
  });

export const getBookingTrend = createChartHandler(
  "bookingTrend",
  "Booking trend chart retrieved successfully"
);

export const getChannelMix = createChartHandler(
  "channelMix",
  "Channel mix chart retrieved successfully"
);

export const getFulfillmentFunnel = createChartHandler(
  "fulfillmentFunnel",
  "Fulfillment funnel chart retrieved successfully"
);

export const getCustomerTypeSplit = createChartHandler(
  "customerTypeSplit",
  "Customer type split chart retrieved successfully"
);

export const getWalletFlow = createChartHandler(
  "walletFlow",
  "Wallet flow chart retrieved successfully"
);

export const getWithdrawalStatus = createChartHandler(
  "withdrawalStatus",
  "Withdrawal status chart retrieved successfully"
);

export const getTopItems = createChartHandler(
  "topItems",
  "Top selling items chart retrieved successfully"
);

export const getServiceDemand = createChartHandler(
  "serviceDemand",
  "Service demand chart retrieved successfully"
);

export const getPeakHours = createChartHandler(
  "peakHours",
  "Peak serving hours chart retrieved successfully"
);

export const getCapacityUtilization = createChartHandler(
  "capacityUtilization",
  "Capacity utilization chart retrieved successfully"
);

export const getOfficialPipeline = createChartHandler(
  "officialPipeline",
  "Official catering pipeline chart retrieved successfully"
);

export const getKioskUsage = createChartHandler(
  "kioskUsage",
  "Kiosk usage chart retrieved successfully"
);
