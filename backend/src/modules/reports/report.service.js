import * as ReportRepository from "./report.repository.js";
import { NotFoundError } from "../../common/errors/appError.js";
import { getMonthDateRange } from "../../utils/dateTime.js";

/**
 * Fetches kitchen preparation summary and customer-type breakdown for a day slot.
 * @param {number} daySlotId - Day slot identifier.
 * @returns {Promise<{summary: Array<Object>, breakdownByCustomerType: Array<Object>}>} Kitchen summary and breakdown datasets.
 */
export const getKitchenSummary = async (daySlotId) => {
  const result = await ReportRepository.getKitchenSummary(daySlotId);
  return result;
};

/**
 * Queries monthly payroll aggregate rows with optional role-derived customer-type scoping.
 * @param {Object} params - Payroll query parameters.
 * @param {string} params.startDate - Inclusive period start date.
 * @param {string} params.endDate - Inclusive period end date.
 * @param {number|string} [params.canteenId] - Optional canteen identifier.
 * @param {Array<string>} [params.allowedTypes] - Optional list of allowed customer type codes used to infer filter when customerType is omitted.
 * @param {string} [params.customerType] - Explicit customer type filter.
 * @param {string} [params.loginId] - Optional login ID filter.
 * @returns {Promise<Array<Object>>} Monthly payroll aggregate rows.
 */
export const findMonthlyPayrollData = async ({
  startDate,
  endDate,
  canteenId,
  allowedTypes,
  customerType,
  loginId,
}) => {
  let cType = customerType;
  if (!cType && Array.isArray(allowedTypes)) {
    const hasPrm = allowedTypes.some((t) => ["PRM", "PERMEMP"].includes(t));
    const hasOce = allowedTypes.some((t) => ["OCE", "OCEEMP"].includes(t));
    if (hasPrm && !hasOce) cType = "PRM";
    else if (!hasPrm && hasOce) cType = "OCE";
    else cType = "ALL";
  }

  return await ReportRepository.getMonthlyPayrollData({
    startDate,
    endDate,
    canteenId,
    customerType: cType || "ALL",
    loginId,
  });
};

/**
 * Finds an employee profile by customer ID for payroll reporting.
 * @param {number|string} customerId - Customer identifier.
 * @returns {Promise<Object|null>} Employee profile record, or null if not found.
 */
export const findEmployeeProfile = async (customerId) => {
  return await ReportRepository.getEmployeeProfile(customerId);
};

/**
 * Finds monthly booking headers for a customer within a date range.
 * @param {Object} params - Query parameters.
 * @param {number|string} params.customerId - Customer identifier.
 * @param {string} params.startDate - Inclusive period start date.
 * @param {string} params.endDate - Inclusive period end date.
 * @returns {Promise<Array<Object>>} Monthly booking header rows.
 */
export const findEmployeeMonthlyBookings = async ({ customerId, startDate, endDate }) => {
  return await ReportRepository.getEmployeeMonthlyBookings({ customerId, startDate, endDate });
};

/**
 * Finds itemized booking details with canteen metadata for the given booking IDs.
 * @param {Array<number|string>} bookIds - Booking identifiers.
 * @returns {Promise<Array<Object>>} Itemized booking rows with canteen details.
 */
export const findBookingItemsWithCanteen = async (bookIds) => {
  return await ReportRepository.getBookingItemsWithCanteen(bookIds);
};

/**
 * Monthly Payroll Summary for Permanent and Other Centre Employees.
 * @param {Object} params - Report filter options.
 * @param {number} [params.month] - Target calendar month (1-12).
 * @param {number} [params.year] - Target calendar year.
 * @param {number|string} [params.canteenId] - Optional canteen ID filter.
 * @param {string} [params.customerType="ALL"] - Customer type filter ("ALL", "PRM"/"PERMEMP", "OCE"/"OCEEMP").
 * @param {string} [params.loginId=""] - Optional login ID filter.
 * @returns {Promise<{period: Object, summary: Object, employees: Array<Object>}>} Period metadata, KPI totals, and employee payroll rows.
 */
export const getMonthlyPayrollReport = async ({
  month,
  year,
  canteenId,
  customerType = "ALL",
  loginId = "",
}) => {
  const { startDate, endDate, targetYear, targetMonth } = getMonthDateRange(year, month);

  // Customer Type filter
  let cType = "ALL";
  const upperType = String(customerType).toUpperCase().trim();
  if (upperType === "PRM" || upperType === "PERMEMP") {
    cType = "PRM";
  } else if (upperType === "OCE" || upperType === "OCEEMP") {
    cType = "OCE";
  }

  const rows = await ReportRepository.getMonthlyPayrollData({
    startDate,
    endDate,
    canteenId,
    customerType: cType,
    loginId,
  });

  // Compute aggregate totals for KPI cards
  const totalEmployees = rows.length;
  let totalDaysBooked = 0;
  let totalBookings = 0;
  let totalServed = 0;
  let totalNoShow = 0;
  let totalAmount = 0;

  for (const r of rows) {
    totalDaysBooked += Number(r.DAYS_BOOKED) || 0;
    totalBookings += Number(r.TOTAL_BOOKINGS) || 0;
    totalServed += Number(r.SERVED_BOOKINGS) || 0;
    totalNoShow += Number(r.NOSHOW_BOOKINGS) || 0;
    totalAmount += Number(r.TOTAL_AMOUNT) || 0;
  }

  return {
    period: {
      year: targetYear,
      month: targetMonth,
      startDate,
      endDate,
    },
    summary: {
      totalEmployees,
      totalDaysBooked,
      totalBookings,
      totalServed,
      totalNoShow,
      totalAmount: Math.round(totalAmount * 100) / 100,
    },
    employees: rows,
  };
};

/**
 * Itemized breakdown of an employee's monthly meal bookings for audit and verification.
 * @param {Object} params - Breakdown query parameters.
 * @param {number|string} params.customerId - Customer identifier.
 * @param {number} [params.month] - Target calendar month (1-12).
 * @param {number} [params.year] - Target calendar year.
 * @returns {Promise<{employee: Object, period: Object, bookings: Array<Object>}>} Employee profile, period metadata, and bookings with line items.
 */
export const getEmployeeMonthlyPayrollBreakdown = async ({
  customerId,
  month,
  year,
}) => {
  const { startDate, endDate, targetYear, targetMonth } = getMonthDateRange(year, month);

  // 1. Fetch employee basic info
  const employee = await ReportRepository.getEmployeeProfile(customerId);

  if (!employee) {
    throw new NotFoundError("Employee profile not found");
  }

  // 2. Fetch booking headers
  const bookingRows = await ReportRepository.getEmployeeMonthlyBookings({
    customerId,
    startDate,
    endDate,
  });

  // 3. Fetch items and canteen details for all these bookings
  const bookIds = bookingRows.map((b) => b.BOOKID);
  let itemsMap = {};
  let canteenMap = {};

  if (bookIds.length > 0) {
    const itemRows = await ReportRepository.getBookingItemsWithCanteen(bookIds);

    for (const item of itemRows) {
      if (!itemsMap[item.BOOKID]) {
        itemsMap[item.BOOKID] = [];
      }
      itemsMap[item.BOOKID].push(item);

      if (item.CANTEENNAME && !canteenMap[item.BOOKID]) {
        canteenMap[item.BOOKID] = item.CANTEENNAME;
      }
    }
  }

  const detailedBookings = bookingRows.map((b) => ({
    ...b,
    CANTEENNAME: canteenMap[b.BOOKID] || "Canteen A",
    ITEMS: itemsMap[b.BOOKID] || [],
  }));

  return {
    employee,
    period: { year: targetYear, month: targetMonth, startDate, endDate },
    bookings: detailedBookings,
  };
};
