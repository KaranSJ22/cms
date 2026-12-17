import {
  getDayMenuWorkspace,
  replaceDayMenuItems,
  submitDayMenu as submitDayMenuRepo,
  approveDayMenu as approveDayMenuRepo,
  rejectDayMenu as rejectDayMenuRepo,
  listPendingDayMenus,
  viewPublishedMenu,
  getDayMenuById as getDayMenuByIdRepo,
  getDayMenusByIds as getDayMenusByIdsRepo,
  bulkCreateMenuForWeek as bulkCreateMenuForWeekRepo,
} from "./daymenu.repository.js";
import { ROLES, canAccessCanteen } from "../../utils/roles.js";
import { BadRequestError, ForbiddenError } from "../../common/errors/appError.js";
import { getTodayIST, addDaysIST } from "../../utils/dateTime.js";

// Canonical Status & Approval State IDs (matching CMS_STATUS)
const STATUS_ACTIVE = 10;
const APPR_STATUS_DRAFT = 20;
const APPR_STATUS_PENDING = 21;
const APPR_STATUS_APPROVED = 22;
const APPR_STATUS_REJECTED = 23;

/**
 * Fetches the day menu workspace items for a day slot.
 *
 * @param {number|string} DAYSLOTID - Day slot ID
 * @returns {Promise<Array<object>>} Day menu workspace rows
 */
export const getWorkspace = async (DAYSLOTID) => {
  return await getDayMenuWorkspace(DAYSLOTID);
};

/**
 * Replaces menu items for a day slot and returns the refreshed workspace.
 *
 * @param {number|string} DAYSLOTID - Day slot ID
 * @param {Array<object>} ITEMSJSON - Replacement menu item list
 * @param {number} CHANGEDBY - Acting user ID
 * @param {string|null} [REMARKS=null] - Optional change remarks
 * @returns {Promise<Array<object>>} Refreshed day menu workspace rows
 */
export const updateMenuItems = async (DAYSLOTID, ITEMSJSON, CHANGEDBY, REMARKS = null) => {
  await replaceDayMenuItems({ DAYSLOTID, ITEMSJSON, CHANGEDBY, REMARKS });
  return await getDayMenuWorkspace(DAYSLOTID);
};

/**
 * Submits a day menu for manager approval and returns the refreshed workspace.
 *
 * @param {number|string} DAYSLOTID - Day slot ID
 * @param {number} SUBMITTEDBY - Submitting user ID
 * @returns {Promise<Array<object>>} Refreshed day menu workspace rows
 */
export const submitDayMenu = async (DAYSLOTID, SUBMITTEDBY) => {
  await submitDayMenuRepo({ DAYSLOTID, SUBMITTEDBY });
  return await getDayMenuWorkspace(DAYSLOTID);
};

/**
 * Approves a pending day menu and returns the refreshed workspace.
 *
 * @param {number|string} DAYSLOTID - Day slot ID
 * @param {string|null} remarks - Approval remarks
 * @param {number} APPROVEDBY - Approving manager user ID
 * @returns {Promise<Array<object>>} Refreshed day menu workspace rows
 */
export const approveDayMenu = async (DAYSLOTID, remarks, APPROVEDBY) => {
  await approveDayMenuRepo({ DAYSLOTID, APPROVEDBY, REMARKS: remarks });
  return await getDayMenuWorkspace(DAYSLOTID);
};

/**
 * Rejects a pending day menu and returns the refreshed workspace.
 *
 * @param {number|string} DAYSLOTID - Day slot ID
 * @param {string|null} remarks - Rejection reason/remarks
 * @param {number} REJECTEDBY - Rejecting manager user ID
 * @returns {Promise<Array<object>>} Refreshed day menu workspace rows
 */
export const rejectDayMenu = async (DAYSLOTID, remarks, REJECTEDBY) => {
  await rejectDayMenuRepo({ DAYSLOTID, REJECTEDBY, REMARKS: remarks });
  return await getDayMenuWorkspace(DAYSLOTID);
};

/**
 * Fetches pending day menus awaiting approval, normalized with formatted dates and counts.
 *
 * @param {number|null} CANTEENID - Optional canteen ID filter
 * @returns {Promise<Array<object>>} Pending day menu summary rows
 */
export const fetchPendingDayMenus = async (CANTEENID) => {
  const pending = await listPendingDayMenus(CANTEENID);
  if (!pending || pending.length === 0) return [];

  return pending.map((s) => ({
    ...s,
    SERVICEDATE: s.SERVICEDATE ? String(s.SERVICEDATE).substring(0, 10) : s.SERVDATE,
    SERVDATE: s.SERVICEDATE ? String(s.SERVICEDATE).substring(0, 10) : s.SERVDATE,
    ITEMCOUNT: Number(s.ITEMCOUNT || 0),
    ITEMSNAMES: s.ITEMSNAMES || "",
  }));
};

/**
 * Fetches published menu items for a canteen, service date, and customer type.
 *
 * @param {number} canteenId - Canteen ID
 * @param {string} serviceDate - Service date (`YYYY-MM-DD`)
 * @param {string} [customerTypeCode="VIS"] - Customer type code for pricing
 * @returns {Promise<Array<object>>} Published menu items
 */
export const fetchPublishedMenu = async (canteenId, serviceDate, customerTypeCode) => {
  return await viewPublishedMenu({
    CANTEENID: canteenId,
    SERVDATE: serviceDate,
    CTYPECODE: customerTypeCode || "VIS",
  });
};

/**
 * Fetches a single day menu item by ID.
 *
 * @param {number|string} DAYMENUID - Day menu item ID
 * @returns {Promise<object|null>} Day menu item record or `null`
 */
export const getDayMenuById = async (DAYMENUID) => {
  return await getDayMenuByIdRepo(DAYMENUID);
};

/**
 * Atomically creates Day Slots (upsert) and inserts Day Menu items for multiple days
 * via stored procedure `CMSBULKCREATEMENUFORWEEK`.
 *
 * @param {object} params - Bulk menu creation parameters forwarded to repository
 * @returns {Promise<Array<object>>} Per-day creation summary rows
 */
export const bulkCreateMenuForWeek = async (params) => {
  return await bulkCreateMenuForWeekRepo(params);
};

/**
 * Looks up DayMenu and item details for a list of `DAYMENUID`s via `CMSGETDAYMENUBATCH`.
 *
 * @param {Array<number|string>} dayMenuIds - List of `DAYMENUID` values
 * @returns {Promise<Array<object>>} Matching day menu item rows
 */
export const getDayMenusByIds = async (dayMenuIds) => {
  return await getDayMenusByIdsRepo(dayMenuIds);
};

/**
 * Creates Day Slots (upsert) and Day Menu items for 7 consecutive days.
 * Enforces role authorization: Assistants can only save as DRAFT or SUBMIT for approval.
 * Only Canteen Managers and System Admins can publish directly.
 *
 * @param {object} payload - Validated body from `bulkCreateDayMenuSchema`
 * @param {object|number} userOrId - Authenticated user object or `USERID`
 * @returns {Promise<Array<object>>} Per-day creation summary rows
 */
export const bulkCreateDayMenu = async (payload, userOrId) => {
  const { CANTEENID, SERVICEID, STARTDATE, STARTTIME, ENDTIME, DAYS, ACTION = "PUBLISH" } = payload;
  const user = typeof userOrId === "object" ? userOrId : { USERID: userOrId };
  const createdBy = user.USERID;

  if (typeof userOrId === "object" && userOrId !== null && !canAccessCanteen(user, CANTEENID, ROLES.CNTMGR, ROLES.CNTAST)) {
    throw new ForbiddenError("You are not assigned to plan menus for this canteen");
  }

  // Cross-field time validation (Zod schema can't express this simply)
  if (ENDTIME <= STARTTIME) {
    throw new BadRequestError("ENDTIME must be strictly after STARTTIME");
  }

  // Ensure at least one day has items
  const hasAnyItems = DAYS.some((d) => d.ITEMS && d.ITEMS.length > 0);
  if (!hasAnyItems) {
    throw new BadRequestError("At least one day must have menu items configured");
  }

  // Ensure at least one day today or in the future has menu items configured (in IST)
  const todayStr = getTodayIST();
  const hasValidFutureItems = DAYS.some((d) => {
    if (!d.ITEMS || d.ITEMS.length === 0) return false;
    const targetDateStr = addDaysIST
      ? addDaysIST(STARTDATE, Number(d.DAYINDEX || 0))
      : (() => {
          const [y, m, day] = String(STARTDATE).split("-").map(Number);
          const dt = new Date(Date.UTC(y, m - 1, day + Number(d.DAYINDEX || 0)));
          return dt.toISOString().slice(0, 10);
        })();
    return targetDateStr >= todayStr;
  });

  if (!hasValidFutureItems) {
    throw new BadRequestError(
      "Cannot submit bulk menu where all configured days are in the past. At least one day today or in the future must have items."
    );
  }

  const isManager = canAccessCanteen(user, CANTEENID, ROLES.CNTMGR);

  const action = String(ACTION).toUpperCase();

  // Assistant cannot publish directly
  if (action === "PUBLISH" && !isManager) {
    throw new ForbiddenError(
      "Canteen Assistants cannot publish menus directly. Menus can only be saved as draft or submitted for manager approval."
    );
  }

  let targetApprStatus = APPR_STATUS_APPROVED;
  if (action === "DRAFT") {
    targetApprStatus = APPR_STATUS_DRAFT;
  } else if (action === "SUBMIT") {
    targetApprStatus = APPR_STATUS_PENDING;
  }

  return await bulkCreateMenuForWeek({
    canteenId: CANTEENID,
    serviceId: SERVICEID,
    startDate: STARTDATE,
    startTime: STARTTIME,
    endTime: ENDTIME,
    days: DAYS,
    createdBy,
    targetApprStatus,
    action,
  });
};


