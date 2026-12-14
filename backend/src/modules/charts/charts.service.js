import { toMySQLDate } from "../../utils/dateTime.js";
import * as ChartsRepository from "./charts.repository.js";

const CHART_DEFINITIONS = Object.freeze({
  bookingTrend: {
    fetcher: ChartsRepository.getBookingTrend,
    numericFields: [
      "TOTAL_BOOKINGS",
      "CREATED_COUNT",
      "SERVED_COUNT",
      "NOSHOW_COUNT",
      "CANCELLED_COUNT",
      "RECOGNIZED_REVENUE",
    ],
  },
  channelMix: {
    fetcher: ChartsRepository.getChannelMix,
    numericFields: ["CANTEENID", "BOOKING_COUNT", "TOTAL_QTY", "TOTAL_AMOUNT"],
  },
  fulfillmentFunnel: {
    fetcher: ChartsRepository.getFulfillmentFunnel,
    numericFields: ["BOOKING_COUNT", "TOTAL_ITEMS_QTY", "TOTAL_AMOUNT"],
  },
  customerTypeSplit: {
    fetcher: ChartsRepository.getCustomerTypeSplit,
    numericFields: [
      "UNIQUE_CUSTOMERS",
      "TOTAL_BOOKINGS",
      "TOTAL_QTY",
      "TOTAL_SPEND",
    ],
  },
  walletFlow: {
    fetcher: ChartsRepository.getWalletFlow,
    numericFields: ["TXN_COUNT", "TOTAL_AMOUNT"],
  },
  withdrawalStatus: {
    fetcher: ChartsRepository.getWithdrawalStatus,
    numericFields: ["REQUEST_COUNT", "TOTAL_AMOUNT"],
  },
  topItems: {
    fetcher: ChartsRepository.getTopItems,
    numericFields: ["MENUITEMID", "TOTAL_QTY_SOLD", "TOTAL_REVENUE"],
  },
  serviceDemand: {
    fetcher: ChartsRepository.getServiceDemand,
    numericFields: ["SERVICEID", "BOOKINGS", "PLATES_QTY", "REVENUE"],
  },
  peakHours: {
    fetcher: ChartsRepository.getPeakHours,
    numericFields: ["SERVE_HOUR", "ORDERS_SERVED", "ITEMS_SERVED"],
  },
  capacityUtilization: {
    fetcher: ChartsRepository.getCapacityUtilization,
    numericFields: ["DAYMENUID", "AVAILQTY", "BOOKED_QTY", "UTILIZATION_PCT"],
  },
  officialPipeline: {
    fetcher: ChartsRepository.getOfficialPipeline,
    numericFields: ["EVENT_COUNT", "TOTAL_ATTENDEES", "TOTAL_VALUE"],
  },
  kioskUsage: {
    fetcher: ChartsRepository.getKioskUsage,
    numericFields: ["KIOSKID", "BOOKINGS_COUNT", "ITEMS_QTY", "TOTAL_AMOUNT"],
  },
});

const coerceNumericFields = (rows, numericFields) =>
  (rows || []).map((row) => {
    const normalized = { ...row };
    for (const key of numericFields) {
      if (normalized[key] !== undefined && normalized[key] !== null) {
        normalized[key] = Number(normalized[key]);
      }
    }
    return normalized;
  });

/**
 * Fetches and normalizes chart rows for the given chart key and query filters.
 *
 * @param {string} chartKey - Chart key defined in `CHART_DEFINITIONS`
 * @param {object} [query={}] - Query parameters (`startDate`, `endDate`, `canteenId`, `limit`)
 * @returns {Promise<Array<object>>} Chart rows with numeric fields coerced to `Number`
 */
export const fetchChartData = async (chartKey, query = {}) => {
  const def = CHART_DEFINITIONS[chartKey];
  if (!def) {
    throw new Error(`Unknown chart definition: ${chartKey}`);
  }

  const filters = {
    startDate: query.startDate ? toMySQLDate(query.startDate) : null,
    endDate: query.endDate ? toMySQLDate(query.endDate) : null,
    canteenId: query.canteenId ? Number(query.canteenId) : null,
    ...(query.limit !== undefined ? { limit: Number(query.limit) } : {}),
  };

  const rows = await def.fetcher(filters);
  return coerceNumericFields(rows, def.numericFields);
};
