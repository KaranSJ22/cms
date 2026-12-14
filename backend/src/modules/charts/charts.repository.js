import { callSP } from "../../db/connection.js";

/**
 * Executes a single-result-set chart read stored procedure with standard date/canteen filters.
 *
 * @param {string} spName - Stored procedure name to invoke via `callSP`
 * @param {object} [filters={}] - Standard chart filter options
 * @param {string|null} [filters.startDate=null] - Start date (`YYYY-MM-DD`)
 * @param {string|null} [filters.endDate=null] - End date (`YYYY-MM-DD`)
 * @param {number|string|null} [filters.canteenId=null] - Optional canteen ID filter
 * @param {Array<*>} [extraParams=[]] - Additional trailing SP parameters (e.g., `limit`)
 * @returns {Promise<Array<object>>} First result set rows returned by the SP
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

/**
 * Fetches daily booking trend metrics via `CMSCHARTBOOKINGTREND`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Booking trend rows
 */
export const getBookingTrend = (filters) =>
  executeChartSP("CMSCHARTBOOKINGTREND", filters);

/**
 * Fetches booking channel mix metrics via `CMSCHARTCHANNELMIX`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Channel mix rows
 */
export const getChannelMix = (filters) =>
  executeChartSP("CMSCHARTCHANNELMIX", filters);

/**
 * Fetches booking fulfillment funnel metrics via `CMSCHARTFULFILLMENTFUNNEL`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Fulfillment funnel rows
 */
export const getFulfillmentFunnel = (filters) =>
  executeChartSP("CMSCHARTFULFILLMENTFUNNEL", filters);

/**
 * Fetches customer-type spend and booking split via `CMSCHARTCUSTOMERTYPESPLIT`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Customer type split rows
 */
export const getCustomerTypeSplit = (filters) =>
  executeChartSP("CMSCHARTCUSTOMERTYPESPLIT", filters);

/**
 * Fetches wallet credit/debit flow metrics via `CMSCHARTWALLETFLOW`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Wallet flow rows
 */
export const getWalletFlow = (filters) =>
  executeChartSP("CMSCHARTWALLETFLOW", filters);

/**
 * Fetches wallet withdrawal request status breakdown via `CMSCHARTWITHDRAWALSTATUS`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Withdrawal status rows
 */
export const getWithdrawalStatus = (filters) =>
  executeChartSP("CMSCHARTWITHDRAWALSTATUS", filters);

/**
 * Fetches top-selling menu items via `CMSCHARTTOPITEMS`.
 *
 * @param {object} params - Chart filters and result limit
 * @param {number} [params.limit=10] - Maximum number of top items to return
 * @returns {Promise<Array<object>>} Top item sales rows
 */
export const getTopItems = ({ limit = 10, ...filters }) =>
  executeChartSP("CMSCHARTTOPITEMS", filters, [Number(limit) || 10]);

/**
 * Fetches meal service demand breakdown via `CMSCHARTSERVICEDEMAND`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Service demand rows
 */
export const getServiceDemand = (filters) =>
  executeChartSP("CMSCHARTSERVICEDEMAND", filters);

/**
 * Fetches peak serving hour metrics via `CMSCHARTPEAKHOURS`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Peak serving hour rows
 */
export const getPeakHours = (filters) =>
  executeChartSP("CMSCHARTPEAKHOURS", filters);

/**
 * Fetches menu item capacity utilization metrics via `CMSCHARTCAPACITYUTIL`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Capacity utilization rows
 */
export const getCapacityUtilization = (filters) =>
  executeChartSP("CMSCHARTCAPACITYUTIL", filters);

/**
 * Fetches official catering pipeline metrics via `CMSCHARTOFFICIALPIPELINE`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Official catering pipeline rows
 */
export const getOfficialPipeline = (filters) =>
  executeChartSP("CMSCHARTOFFICIALPIPELINE", filters);

/**
 * Fetches kiosk serving usage metrics via `CMSCHARTKIOSKUSAGE`.
 *
 * @param {object} filters - Chart filters (`startDate`, `endDate`, `canteenId`)
 * @returns {Promise<Array<object>>} Kiosk usage rows
 */
export const getKioskUsage = (filters) =>
  executeChartSP("CMSCHARTKIOSKUSAGE", filters);
