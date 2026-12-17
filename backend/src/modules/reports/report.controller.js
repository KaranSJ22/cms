import { sendSuccess } from "../../utils/apiResponse.js";
import { ForbiddenError } from "../../common/errors/appError.js";
import { getResourceCanteenId } from "../canteen/canteen.service.js";
import { ROLES, isSysAdmin, canAccessCanteen, getDefaultCanteenId } from "../../utils/roles.js";
import * as ReportService from "./report.service.js";

/** Retrieves kitchen preparation summary for a day slot (GET /api/reports/kitchen-summary). */
export const getKitchenSummary = async (req, res, next) => {
  try {
    const daySlotId = parseInt(req.query.daySlotId, 10);
    const canteenId = await getResourceCanteenId("DAYSLOT", daySlotId);
    if (canteenId && !canAccessCanteen(req.user, canteenId, ROLES.CNTMGR, ROLES.CNTAST)) {
      throw new ForbiddenError("You are not assigned to this canteen");
    }
    const result = await ReportService.getKitchenSummary(daySlotId);
    sendSuccess(res, result, "Kitchen summary retrieved successfully", 200);
  } catch (error) {
    next(error);
  }
};

/** Retrieves the monthly payroll recovery report (GET /api/reports/monthly-payroll). */
export const getMonthlyPayrollReport = async (req, res, next) => {
  try {
    const filters = { ...(req.validated?.query || req.query) };
    if (filters.canteenId) {
      if (!canAccessCanteen(req.user, filters.canteenId, ROLES.CNTMGR, ROLES.CNTAST)) {
        throw new ForbiddenError("You are not assigned to this canteen");
      }
    } else if (!isSysAdmin(req.user)) {
      filters.canteenId = getDefaultCanteenId(req.user, [ROLES.CNTMGR, ROLES.CNTAST]);
    }
    const result = await ReportService.getMonthlyPayrollReport(filters);
    sendSuccess(res, result, "Monthly payroll report retrieved successfully", 200);
  } catch (error) {
    next(error);
  }
};

/** Retrieves an employee's itemized monthly payroll breakdown (GET /api/reports/monthly-payroll/:customerId). */
export const getEmployeeMonthlyPayrollBreakdown = async (req, res, next) => {
  try {
    const customerId = req.params.customerId;
    const { month, year } = req.validated?.query || req.query;
    const result = await ReportService.getEmployeeMonthlyPayrollBreakdown({
      customerId: parseInt(customerId, 10),
      month,
      year,
    });
    sendSuccess(res, result, "Employee payroll breakdown retrieved successfully", 200);
  } catch (error) {
    next(error);
  }
};
