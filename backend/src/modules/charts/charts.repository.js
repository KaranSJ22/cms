import { callSP } from "../../db/connection.js";

/**
 * Executes a single-result-set chart read stored procedure with standard date/canteen filters.
 */
export const executeChartSP = async (
  spName,
  { startDate = null, endDate = null, canteenId = null } = {},
  extraParams = []
) => {
  const normalizedCanteenId = canteenId ? Number(canteenId) : null;
  const { firstSet } = await callSP(spName, [
    startDate || null,
    endDate || null,
    normalizedCanteenId,
    ...extraParams,
  ]);
  return firstSet;
};

export const getBookingTrend = (filters) =>
  executeChartSP("CMSCHARTBOOKINGTREND", filters);

export const getChannelMix = (filters) =>
  executeChartSP("CMSCHARTCHANNELMIX", filters);

export const getFulfillmentFunnel = (filters) =>
  executeChartSP("CMSCHARTFULFILLMENTFUNNEL", filters);

export const getCustomerTypeSplit = (filters) =>
  executeChartSP("CMSCHARTCUSTOMERTYPESPLIT", filters);

export const getWalletFlow = (filters) =>
  executeChartSP("CMSCHARTWALLETFLOW", filters);

export const getWithdrawalStatus = (filters) =>
  executeChartSP("CMSCHARTWITHDRAWALSTATUS", filters);

export const getTopItems = ({ limit = 10, ...filters }) =>
  executeChartSP("CMSCHARTTOPITEMS", filters, [Number(limit) || 10]);

export const getServiceDemand = (filters) =>
  executeChartSP("CMSCHARTSERVICEDEMAND", filters);

export const getPeakHours = (filters) =>
  executeChartSP("CMSCHARTPEAKHOURS", filters);

export const getCapacityUtilization = (filters) =>
  executeChartSP("CMSCHARTCAPACITYUTIL", filters);

export const getOfficialPipeline = (filters) =>
  executeChartSP("CMSCHARTOFFICIALPIPELINE", filters);

export const getKioskUsage = (filters) =>
  executeChartSP("CMSCHARTKIOSKUSAGE", filters);
