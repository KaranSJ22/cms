import { callSP, withConnection } from "../../db/connection.js";

/**
 * Retrieves kitchen preparation summary and customer-type breakdown for a day slot via SP `CMSGETKITCHENSUMMARY`.
 * @param {number} PDAYSLOTID - Day slot identifier.
 * @returns {Promise<{summary: Array<Object>, breakdownByCustomerType: Array<Object>}>} Summary rows (`CMSGETKITCHENSUMMARY`) and customer-type breakdown rows (`CMSGETKITSUMTYP`).
 */
export const getKitchenSummary = async (PDAYSLOTID) => {
  return withConnection(async (conn) => {
    const { firstSet: summary } = await conn.callSP("CMSGETKITCHENSUMMARY", [PDAYSLOTID]);
    const { firstSet: breakdownByCustomerType } = await conn.callSP("CMSGETKITSUMTYP", [PDAYSLOTID]);
    return {
      summary: summary || [],
      breakdownByCustomerType: breakdownByCustomerType || [],
    };
  });
};

/**
 * Retrieves monthly payroll recovery aggregates for permanent and OCE employees via SP `CMSREPORTMONTHLYPAYROLL`.
 * @param {Object} params - Payroll report filters.
 * @param {string} params.startDate - Inclusive period start date.
 * @param {string} params.endDate - Inclusive period end date.
 * @param {number|string|null} [params.canteenId=null] - Optional canteen ID filter.
 * @param {string} [params.customerType="ALL"] - Customer type filter ("ALL", "PRM", or "OCE").
 * @param {string|null} [params.loginId=null] - Optional login ID filter.
 * @returns {Promise<Array<Object>>} Monthly payroll aggregate rows.
 */
export const getMonthlyPayrollData = async ({
  startDate,
  endDate,
  canteenId = null,
  customerType = "ALL",
  loginId = null,
}) => {
  const { firstSet } = await callSP("CMSREPORTMONTHLYPAYROLL", [
    startDate,
    endDate,
    canteenId ? parseInt(canteenId, 10) : null,
    customerType || "ALL",
    loginId && loginId.trim() ? loginId.trim() : null,
  ]);
  return firstSet;
};

/**
 * Retrieves employee profile for monthly payroll settlement slips via SP `CMSREPORTGETEMPLOYEEPROFILE`.
 * @param {number|string} customerId - Customer identifier.
 * @returns {Promise<Object|null>} Employee profile record, or null if not found.
 */
export const getEmployeeProfile = async (customerId) => {
  const { firstRow } = await callSP("CMSREPORTGETEMPLOYEEPROFILE", [
    parseInt(customerId, 10),
  ]);
  return firstRow;
};

/**
 * Retrieves monthly bookings for employee settlement slips via SP `CMSREPORTGETEMPLOYEEBOOKINGS`.
 * @param {Object} params - Query parameters.
 * @param {number|string} params.customerId - Customer identifier.
 * @param {string} params.startDate - Inclusive period start date.
 * @param {string} params.endDate - Inclusive period end date.
 * @returns {Promise<Array<Object>>} Booking header rows for the period.
 */
export const getEmployeeMonthlyBookings = async ({
  customerId,
  startDate,
  endDate,
}) => {
  const { firstSet } = await callSP("CMSREPORTGETEMPLOYEEBOOKINGS", [
    parseInt(customerId, 10),
    startDate,
    endDate,
  ]);
  return firstSet;
};

/**
 * Retrieves itemized breakdown with canteen details for a list of booking IDs via SP `CMSREPORTGETBOOKINGITEMS`.
 * @param {Array<number|string>} bookIds - Booking identifiers to fetch items for.
 * @returns {Promise<Array<Object>>} Itemized booking rows with canteen details, or an empty array if no valid IDs are provided.
 */
export const getBookingItemsWithCanteen = async (bookIds) => {
  if (!bookIds || bookIds.length === 0) return [];
  const ids = Array.isArray(bookIds) ? bookIds.map(Number).filter(Boolean) : [];
  if (ids.length === 0) return [];

  const { firstSet } = await callSP("CMSREPORTGETBOOKINGITEMS", [
    JSON.stringify(ids),
  ]);
  return firstSet;
};
