import { callSP } from "../../db/connection.js";
import { toMySQLDateTime } from "../../utils/dateTime.js";

/**
 * Fetches all menu items and workspace metadata for a day slot via `CMSGETDMENUWORKSPACE`.
 *
 * @param {number|string} DAYSLOTID - Day slot ID
 * @returns {Promise<Array<object>>} Day menu workspace rows
 */
export const getDayMenuWorkspace = async (DAYSLOTID) => {
  const { firstSet } = await callSP("CMSGETDMENUWORKSPACE", [Number(DAYSLOTID)]);
  return firstSet;
};

/**
 * Atomically replaces menu items for a day slot via `CMSREPLACEDMENUITEMS`.
 *
 * @param {object} params - Replacement payload
 * @param {number|string} params.DAYSLOTID - Day slot ID
 * @param {Array<object>} params.ITEMSJSON - Menu items with optional `BOOKUNTIL` and `CANCELUNTIL` timestamps
 * @param {number} params.CHANGEDBY - Acting user ID
 * @param {string|null} [params.REMARKS=null] - Optional change remarks
 * @returns {Promise<boolean>} `true` when the SP completes
 */
export const replaceDayMenuItems = async ({ DAYSLOTID, ITEMSJSON, CHANGEDBY, REMARKS = null }) => {
  const sanitizedItems = (ITEMSJSON || []).map((item) => ({
    ...item,
    BOOKUNTIL: item.BOOKUNTIL ? toMySQLDateTime(item.BOOKUNTIL) : null,
    CANCELUNTIL: item.CANCELUNTIL ? toMySQLDateTime(item.CANCELUNTIL) : null,
  }));
  await callSP("CMSREPLACEDMENUITEMS", [
    Number(DAYSLOTID),
    JSON.stringify(sanitizedItems),
    Number(CHANGEDBY),
    REMARKS,
  ]);
  return true;
};

/**
 * Submits a draft day menu for manager approval via `CMSSUBMITDMENU`.
 *
 * @param {object} params - Submission payload
 * @param {number|string} params.DAYSLOTID - Day slot ID
 * @param {number} params.SUBMITTEDBY - Submitting user ID
 * @returns {Promise<boolean>} `true` when the SP completes
 */
export const submitDayMenu = async ({ DAYSLOTID, SUBMITTEDBY }) => {
  await callSP("CMSSUBMITDMENU", [Number(DAYSLOTID), Number(SUBMITTEDBY), null]);
  return true;
};

/**
 * Approves and publishes a pending day menu via `CMSAPPROVEDMENU`.
 *
 * @param {object} params - Approval payload
 * @param {number|string} params.DAYSLOTID - Day slot ID
 * @param {number} params.APPROVEDBY - Approving manager user ID
 * @param {string|null} [params.REMARKS=null] - Optional approval remarks
 * @returns {Promise<boolean>} `true` when the SP completes
 */
export const approveDayMenu = async ({ DAYSLOTID, APPROVEDBY, REMARKS = null }) => {
  await callSP("CMSAPPROVEDMENU", [Number(DAYSLOTID), Number(APPROVEDBY), REMARKS]);
  return true;
};

/**
 * Rejects a pending day menu back to draft/rejected state via `CMSREJECTDMENU`.
 *
 * @param {object} params - Rejection payload
 * @param {number|string} params.DAYSLOTID - Day slot ID
 * @param {number} params.REJECTEDBY - Rejecting manager user ID
 * @param {string|null} [params.REMARKS=null] - Rejection reason/remarks
 * @returns {Promise<boolean>} `true` when the SP completes
 */
export const rejectDayMenu = async ({ DAYSLOTID, REJECTEDBY, REMARKS = null }) => {
  await callSP("CMSREJECTDMENU", [Number(DAYSLOTID), Number(REJECTEDBY), REMARKS]);
  return true;
};

/**
 * Lists day menus pending approval via `CMSLISTPENDINGDMENUS`.
 *
 * @param {number|null} [CANTEENID=null] - Optional canteen ID filter
 * @returns {Promise<Array<object>>} Pending day menu summary rows
 */
export const listPendingDayMenus = async (CANTEENID = null) => {
  const { firstSet } = await callSP("CMSLISTPENDINGDMENUS", [CANTEENID]);
  return firstSet;
};

/**
 * Fetches published menu items for a canteen, service date, and customer type via `CMSVIEWMENU`.
 *
 * @param {object} params - Menu lookup parameters
 * @param {number} params.CANTEENID - Canteen ID
 * @param {string} params.SERVDATE - Service date (`YYYY-MM-DD`)
 * @param {string} params.CTYPECODE - Customer type code for pricing
 * @returns {Promise<Array<object>>} Published menu rows
 */
export const viewPublishedMenu = async ({ CANTEENID, SERVDATE, CTYPECODE }) => {
  const { firstSet } = await callSP("CMSVIEWMENU", [
    CANTEENID,
    SERVDATE,
    CTYPECODE,
  ]);
  return firstSet;
};

/**
 * Fetches a single day menu item by ID via `CMSGETDAYMENUBYID`.
 *
 * @param {number|string} DAYMENUID - Day menu item ID
 * @returns {Promise<object|null>} Day menu item record or `null`
 */
export const getDayMenuById = async (DAYMENUID) => {
  const { firstRow } = await callSP("CMSGETDAYMENUBYID", [Number(DAYMENUID)]);
  return firstRow;
};

/**
 * Fetches multiple day menu items by ID list via `CMSGETDAYMENUBATCH`.
 *
 * @param {Array<number|string>} dayMenuIds - Array of `DAYMENUID` values
 * @returns {Promise<Array<object>>} Matching day menu item rows
 */
export const getDayMenusByIds = async (dayMenuIds) => {
  const ids = Array.isArray(dayMenuIds) ? dayMenuIds.map(Number).filter(Boolean) : [];
  if (ids.length === 0) return [];
  const { firstSet } = await callSP("CMSGETDAYMENUBATCH", [JSON.stringify(ids)]);
  return firstSet;
};

/**
 * Atomically upserts day slots and creates day menu items for a week via `CMSBULKCREATEMENUFORWEEK`.
 *
 * @param {object} params - Bulk creation payload
 * @param {number} params.canteenId - Canteen ID
 * @param {number} params.serviceId - Meal service ID
 * @param {string} params.startDate - Week start date (`YYYY-MM-DD`)
 * @param {string} params.startTime - Slot start time (`HH:mm:ss`)
 * @param {string} params.endTime - Slot end time (`HH:mm:ss`)
 * @param {Array<object>} params.days - Per-day menu item configurations
 * @param {number} params.createdBy - Acting user ID
 * @param {number} params.targetApprStatus - Target approval status ID (`20`, `21`, or `22`)
 * @param {string} params.action - Action mode (`DRAFT`, `SUBMIT`, or `PUBLISH`)
 * @returns {Promise<Array<object>>} Normalized per-day execution summary rows
 */
export const bulkCreateMenuForWeek = async ({
  canteenId,
  serviceId,
  startDate,
  startTime,
  endTime,
  days,
  createdBy,
  targetApprStatus,
  action,
}) => {
  const sanitizedDays = (days || []).map((day) => ({
    ...day,
    ITEMS: (day.ITEMS || []).map((item) => ({
      ...item,
      BOOKUNTIL: item.BOOKUNTIL ? toMySQLDateTime(item.BOOKUNTIL) : null,
      CANCELUNTIL: item.CANCELUNTIL ? toMySQLDateTime(item.CANCELUNTIL) : null,
    })),
  }));

  const { firstSet } = await callSP("CMSBULKCREATEMENUFORWEEK", [
    canteenId,
    serviceId,
    startDate,
    startTime,
    endTime,
    JSON.stringify(sanitizedDays),
    createdBy,
    targetApprStatus,
    action,
  ]);

  return firstSet.map((row) => ({
    date: row.date,
    daySlotId: row.daySlotId,
    slotNo: row.slotNo,
    isNewSlot: Boolean(row.isNewSlot),
    itemsInserted: Number(row.itemsInserted || 0),
    timingUpdated: Boolean(row.timingUpdated),
    skipped: Boolean(row.skipped),
    reason: row.reason || null,
    statusId: row.statusId != null ? Number(row.statusId) : null,
    action: row.action,
  }));
};
