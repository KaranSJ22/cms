import { callSP, withConnection } from "../../db/connection.js";

/**
 * Official Request Repository
 * Centralized data access layer for official catering requests, combos, and workflows.
 * 100% Stored Procedures (SPs) via centralized callSP gateway.
 */

// ============================================================
// 1. SERVICES & COMBOS (CANTEEN MANAGER)
// ============================================================

/**
 * Lists official catering services for a canteen with nested combos and combo items using `CMSOFFLISTSERVICES`, `CMSOFFLSTCMBOS`, and `CMSOFFLSTCMBITM`.
 * @param {number|string} canteenId - Canteen ID.
 * @param {number|string|null} [statusId=null] - Optional status ID filter.
 * @returns {Promise<Array<Object>>} Services enriched with `COMBOS[].ITEMS`.
 */
export const listServicesByCanteen = async (canteenId, statusId = null) => {
  return withConnection(async (conn) => {
    const params = [canteenId, statusId || null];
    const { firstSet: services } = await conn.callSP("CMSOFFLISTSERVICES", params);
    const { firstSet: combos } = await conn.callSP("CMSOFFLSTCMBOS", params);
    const { firstSet: comboItems } = await conn.callSP("CMSOFFLSTCMBITM", params);

    const itemsByCombo = {};
    for (const item of comboItems || []) {
      if (!itemsByCombo[item.OFFCOMBOID]) {
        itemsByCombo[item.OFFCOMBOID] = [];
      }
      itemsByCombo[item.OFFCOMBOID].push(item);
    }

    const combosByService = {};
    for (const combo of combos || []) {
      combo.ITEMS = itemsByCombo[combo.OFFCOMBOID] || [];
      if (!combosByService[combo.OFFSERVID]) {
        combosByService[combo.OFFSERVID] = [];
      }
      combosByService[combo.OFFSERVID].push(combo);
    }

    return (services || []).map((s) => ({
      ...s,
      COMBOS: combosByService[s.OFFSERVID] || [],
    }));
  });
};

/**
 * Retrieves an official service with its nested combos and items using `CMSOFFGETSERVICE`, `CMSOFFGETSVCCMB`, and `CMSOFFGETSVCITM`.
 * @param {number|string} serviceId - Official service ID.
 * @returns {Promise<Object|null>} Service with `COMBOS[].ITEMS` or `null`.
 */
export const getServiceDetails = async (serviceId) => {
  const sid = Number(serviceId);
  return withConnection(async (conn) => {
    const { firstRow: service } = await conn.callSP("CMSOFFGETSERVICE", [sid]);
    if (!service) return null;

    const { firstSet: combos } = await conn.callSP("CMSOFFGETSVCCMB", [sid]);
    const { firstSet: items } = await conn.callSP("CMSOFFGETSVCITM", [sid]);

    const itemsByCombo = {};
    for (const item of items || []) {
      if (!itemsByCombo[item.OFFCOMBOID]) itemsByCombo[item.OFFCOMBOID] = [];
      itemsByCombo[item.OFFCOMBOID].push(item);
    }

    service.COMBOS = (combos || []).map((c) => ({
      ...c,
      ITEMS: itemsByCombo[c.OFFCOMBOID] || [],
    }));

    return service;
  });
};

/**
 * Creates an official catering service using stored procedure `CMSOFFCREATESERVICE` and returns its full details via `CMSOFFGETSERVICE`.
 * @param {Object} serviceData - Service payload (`CANTEENID`, `SERVNAME`, `DESCR`, `CUTOFFHOURS`, `REQAPPRLVL`).
 * @param {number|string} userId - Acting manager user ID.
 * @returns {Promise<Object|null>} Newly created service details.
 */
export const createService = async (serviceData, userId) => {
  const { CANTEENID, SERVNAME, DESCR, CUTOFFHOURS, REQAPPRLVL } = serviceData;
  const { firstRow } = await callSP("CMSOFFCREATESERVICE", [
    CANTEENID,
    SERVNAME,
    DESCR || null,
    CUTOFFHOURS || 24,
    REQAPPRLVL || "L1",
    userId,
  ]);
  const insertId = firstRow?.OFFSERVID;
  return await getServiceDetails(insertId);
};

/**
 * Updates an official catering service using stored procedure `CMSOFFUPDATESERVICE` and returns refreshed details via `CMSOFFGETSERVICE`.
 * @param {number|string} serviceId - Official service ID.
 * @param {Object} updateData - Fields to update (`SERVNAME`, `DESCR`, `CUTOFFHOURS`, `REQAPPRLVL`, `STATUSID`).
 * @param {number|string} userId - Acting manager user ID.
 * @returns {Promise<Object|null>} Updated service details.
 */
export const updateService = async (serviceId, updateData, userId) => {
  const { SERVNAME, DESCR, CUTOFFHOURS, REQAPPRLVL, STATUSID } = updateData;
  const sid = Number(serviceId);
  await callSP("CMSOFFUPDATESERVICE", [
    sid,
    SERVNAME !== undefined ? SERVNAME : null,
    DESCR !== undefined ? DESCR : null,
    CUTOFFHOURS !== undefined ? Number(CUTOFFHOURS) : null,
    REQAPPRLVL !== undefined ? REQAPPRLVL : null,
    STATUSID !== undefined ? Number(STATUSID) : null,
    Number(userId),
  ]);
  return await getServiceDetails(sid);
};

/**
 * Creates a catering combo with optional item list using stored procedure `CMSOFFCREATECOMBO`.
 * @param {Object} comboData - Combo creation payload (`OFFSERVID`, `COMBONAME`, `DESCR`, `GROSSPRICE`, `HANDLINGCHARGE`, `COMBOPRICE`, `ITEMS`).
 * @param {number|string} userId - Acting manager user ID.
 * @returns {Promise<number|undefined>} Newly created `OFFCOMBOID` from `firstRow`.
 */
export const createCombo = async (comboData, userId) => {
  const { OFFSERVID, COMBONAME, DESCR, GROSSPRICE, HANDLINGCHARGE, COMBOPRICE, ITEMS } = comboData;
  const grossVal = Number(GROSSPRICE !== undefined ? GROSSPRICE : (COMBOPRICE || 0));
  const handlingVal = Number(HANDLINGCHARGE !== undefined ? HANDLINGCHARGE : 0.0);
  const comboPriceVal = Number((grossVal + handlingVal).toFixed(2));
  const itemsJson = ITEMS && ITEMS.length > 0 ? JSON.stringify(ITEMS) : null;

  const { firstRow } = await callSP("CMSOFFCREATECOMBO", [
    OFFSERVID,
    COMBONAME,
    DESCR || null,
    grossVal,
    handlingVal,
    comboPriceVal,
    itemsJson,
    userId,
  ]);
  return firstRow?.OFFCOMBOID;
};

/**
 * Updates a catering combo using stored procedure `CMSOFFUPDATECOMBO`.
 * @param {number|string} comboId - Official combo ID.
 * @param {Object} updateData - Combo update fields (`COMBONAME`, `DESCR`, `GROSSPRICE`, `HANDLINGCHARGE`, `COMBOPRICE`, `STATUSID`, `ITEMS`).
 * @param {number|string} userId - Acting manager user ID.
 * @returns {Promise<boolean>} True once the procedure completes.
 */
export const updateCombo = async (comboId, updateData, userId) => {
  const grossVal = updateData.GROSSPRICE !== undefined ? Number(updateData.GROSSPRICE) : null;
  const handlingVal = updateData.HANDLINGCHARGE !== undefined ? Number(updateData.HANDLINGCHARGE) : null;
  const comboPriceVal = updateData.COMBOPRICE !== undefined ? Number(updateData.COMBOPRICE) : null;
  const itemsJson = updateData.ITEMS ? JSON.stringify(updateData.ITEMS) : null;

  await callSP("CMSOFFUPDATECOMBO", [
    Number(comboId),
    updateData.COMBONAME || null,
    updateData.DESCR || null,
    grossVal,
    handlingVal,
    comboPriceVal,
    updateData.STATUSID ? Number(updateData.STATUSID) : null,
    itemsJson,
    Number(userId),
  ]);
  return true;
};

/**
 * Soft-deletes/deactivates a catering combo using stored procedure `CMSOFFDELETECOMBO`.
 * @param {number|string} comboId - Official combo ID.
 * @param {number|string} userId - Acting manager user ID.
 * @returns {Promise<boolean>} True once the procedure completes.
 */
export const deleteCombo = async (comboId, userId) => {
  await callSP("CMSOFFDELETECOMBO", [Number(comboId), Number(userId)]);
  return true;
};

/**
 * Lists menu items eligible for official catering combos using stored procedure `CMSOFFLISTMENUITEMS`.
 * @param {number|string|null} [canteenId=null] - Optional canteen ID filter.
 * @returns {Promise<Array<Object>>} Menu items with numeric `UNITPRICE` (`firstSet`).
 */
export const listAvailableMenuItems = async (canteenId = null) => {
  const { firstSet } = await callSP("CMSOFFLISTMENUITEMS", [canteenId || null]);
  return firstSet.map((r) => ({
    ...r,
    UNITPRICE: Number(r.OFFPRICE),
  }));
};

// ============================================================
// 2. LEVEL MAPPINGS & APPROVER ELIGIBILITY
// ============================================================

/**
 * Lists employee-to-approver-level mappings using stored procedure `CMSOFFLISTLEVELMAPS`.
 * @returns {Promise<Array<Object>>} Level mapping rows (`firstSet`).
 */
export const listLevelMappings = async () => {
  const { firstSet } = await callSP("CMSOFFLISTLEVELMAPS");
  return firstSet;
};

/**
 * Creates or updates an employee approval level mapping using stored procedure `CMSOFFUPSERTLEVELMAP` and returns refreshed mappings.
 * @param {Object} params - Mapping payload.
 * @param {string} params.EMPLEVEL - Employee level/grade code.
 * @param {string} params.APPRLVL - Approval tier (`L1` or `L2`).
 * @param {number} [params.ISACTIVE=1] - Active flag (`1` or `0`).
 * @param {number|string} userId - Acting administrator user ID.
 * @returns {Promise<Array<Object>>} Updated level mapping list.
 */
export const upsertLevelMapping = async ({ EMPLEVEL, APPRLVL, ISACTIVE = 1 }, userId) => {
  await callSP("CMSOFFUPSERTLEVELMAP", [
    EMPLEVEL,
    APPRLVL,
    ISACTIVE ?? 1,
    userId,
  ]);
  return await listLevelMappings();
};

/**
 * Lists eligible approvers for an approval tier excluding the requester using stored procedure `CMSOFFGETAPPROVERS`.
 * @param {string|null} apprLvl - Optional approval tier (`L1` or `L2`).
 * @param {number|string|null} requesterUserId - Requester user ID to exclude.
 * @returns {Promise<Array<Object>>} Eligible approver rows (`firstSet`).
 */
export const getEligibleApprovers = async (apprLvl, requesterUserId) => {
  const { firstSet } = await callSP("CMSOFFGETAPPROVERS", [
    apprLvl || null,
    requesterUserId || null,
  ]);
  return firstSet;
};

/**
 * Retrieves an approver's mapped approval tier using stored procedure `CMSOFFGETAPPROVERLEVEL`.
 * @param {number|string} approverUserId - Approver user ID.
 * @returns {Promise<Object|null>} Approver level record (`firstRow`).
 */
export const getApproverLevel = async (approverUserId) => {
  const { firstRow } = await callSP("CMSOFFGETAPPROVERLEVEL", [approverUserId]);
  return firstRow;
};

// ============================================================
// 3. BOOKING CREATION (EMPLOYEE)
// ============================================================

/**
 * Creates an official catering booking using stored procedure `CMSOFFCREATEBOOKING`.
 * @param {Object} params - Official booking creation parameters.
 * @param {number|string} params.canteenId - Canteen ID.
 * @param {number|string} params.offServId - Official service ID.
 * @param {number|string} params.offComboId - Official combo ID.
 * @param {number|string} params.customerId - Requester customer ID.
 * @param {number|string} params.userId - Requester user ID.
 * @param {string} params.purpose - Event/meeting purpose.
 * @param {string} params.venue - Delivery/event venue.
 * @param {string} params.eventDateTimeIST - Event datetime formatted for MySQL IST.
 * @param {number} params.quantity - Combo quantity.
 * @param {number} params.noOfPeople - Number of attendees.
 * @param {string|null} params.apprLvl - Approval level (`L1` or `L2`).
 * @param {number|string} params.approverId - Designated approver user ID.
 * @param {number} params.grossUnitPrice - Fallback gross unit price.
 * @param {number} params.handlingCharge - Fallback handling charge.
 * @param {number} params.totalAmount - Fallback total amount.
 * @returns {Promise<Object>} Created official booking summary (`OFFBOOKID`, `BOOKNO`, `STATUS`, `UNITPRICE`, `HANDLINGCHARGE`, `TOTALAMOUNT`).
 */
export const createOfficialBooking = async ({
  canteenId,
  offServId,
  offComboId,
  customerId,
  userId,
  purpose,
  venue,
  eventDateTimeIST,
  quantity,
  noOfPeople,
  apprLvl,
  approverId,
  grossUnitPrice,
  handlingCharge,
  totalAmount,
}) => {
  const { firstRow: row } = await callSP("CMSOFFCREATEBOOKING", [
    Number(canteenId),
    Number(offServId),
    Number(offComboId),
    Number(customerId),
    Number(userId),
    purpose,
    venue,
    eventDateTimeIST,
    Number(quantity),
    Number(noOfPeople),
    apprLvl || null,
    Number(approverId),
  ]);
  return {
    OFFBOOKID: row?.OFFBOOKID,
    BOOKNO: row?.BOOKNO,
    STATUS: row?.STATUS || "Submitted",
    UNITPRICE: Number(row?.UNITPRICE ?? grossUnitPrice),
    HANDLINGCHARGE: Number(row?.HANDLINGCHARGE ?? handlingCharge),
    TOTALAMOUNT: Number(row?.TOTALAMOUNT ?? totalAmount),
  };
};

/**
 * Retrieves an official booking with combo items and workflow history using `CMSOFFGETBOOKING`, `CMSOFFGETBKITMS`, and `CMSOFFGETBKHIST`.
 * @param {number|string} bookingId - Official booking ID.
 * @returns {Promise<Object|null>} Booking object with `ITEMS` and `HISTORY`, or `null`.
 */
export const getOfficialBookingById = async (bookingId) => {
  const id = Number(bookingId);
  return withConnection(async (conn) => {
    const { firstRow: booking } = await conn.callSP("CMSOFFGETBOOKING", [id]);
    if (!booking) return null;

    const { firstSet: items } = await conn.callSP("CMSOFFGETBKITMS", [id]);
    const { firstSet: history } = await conn.callSP("CMSOFFGETBKHIST", [id]);

    booking.ITEMS = items || [];
    booking.HISTORY = history || [];
    return booking;
  });
};

/**
 * Lists official bookings created by a customer using stored procedure `CMSOFFLISTMYBOOKINGS`.
 * @param {number|string} customerId - Customer ID.
 * @returns {Promise<Array<Object>>} Customer's official booking rows (`firstSet`).
 */
export const listMyOfficialBookings = async (customerId) => {
  const { firstSet } = await callSP("CMSOFFLISTMYBOOKINGS", [Number(customerId)]);
  return firstSet;
};

// ============================================================
// 4. APPROVER WORKFLOW
// ============================================================

/**
 * Lists official bookings assigned to an approver using stored procedure `CMSOFFLISTASSIGNEDAPPR`.
 * @param {number|string} approverUserId - Approver user ID.
 * @returns {Promise<Array<Object>>} Assigned official booking rows (`firstSet`).
 */
export const listAssignedApprovals = async (approverUserId) => {
  const { firstSet } = await callSP("CMSOFFLISTASSIGNEDAPPR", [Number(approverUserId)]);
  return firstSet;
};

/**
 * Processes an approver action (`APPROVE`/`FORWARD` or `REJECT`) using stored procedure `CMSOFFPROCESSAPPROVER`.
 * @param {Object} params - Approver action payload.
 * @param {number|string} params.bookingId - Official booking ID.
 * @param {string} params.action - Requested action (`APPROVE`, `FORWARD`, or `REJECT`).
 * @param {string|null} [params.rejReason] - Rejection reason when rejecting.
 * @param {number|string} params.approverUserId - Acting approver user ID.
 * @returns {Promise<{OFFBOOKID: number|string, ACTION: string, STATUSID: number}>} Normalized workflow transition result.
 */
export const processApproverAction = async ({ bookingId, action, rejReason, approverUserId }) => {
  const id = Number(bookingId);
  const spAction = action === "APPROVE" ? "FORWARD" : action;
  const { firstRow: row } = await callSP("CMSOFFPROCESSAPPROVER", [
    id,
    spAction,
    rejReason || null,
    Number(approverUserId),
  ]);
  const nextStatus = (action === "APPROVE" || action === "FORWARD") ? 36 : 38;
  const actionLabel = action === "APPROVE" ? "APPROVED" : (action === "FORWARD" ? "FORWARDED" : "REJECTED");
  return {
    OFFBOOKID: row?.OFFBOOKID || id,
    ACTION: row?.ACTION || actionLabel,
    STATUSID: row?.STATUSID || nextStatus,
  };
};

// ============================================================
// 5. CANTEEN MANAGER WORKFLOW
// ============================================================

/**
 * Lists official bookings awaiting Canteen Manager confirmation using stored procedure `CMSOFFLISTMGRPENDING`.
 * @param {number|string} canteenId - Canteen ID.
 * @returns {Promise<Array<Object>>} Pending manager approval rows (`firstSet`).
 */
export const listManagerPendingBookings = async (canteenId) => {
  const { firstSet } = await callSP("CMSOFFLISTMGRPENDING", [Number(canteenId)]);
  return firstSet;
};

/**
 * Processes a Canteen Manager confirmation or rejection using stored procedure `CMSOFFPROCESSMANAGER`.
 * @param {Object} params - Manager action payload.
 * @param {number|string} params.bookingId - Official booking ID.
 * @param {string} params.action - Requested action (`ACCEPT` or `REJECT`).
 * @param {string|null} [params.rejReason] - Rejection reason when rejecting.
 * @param {number|string} params.managerUserId - Acting manager user ID.
 * @returns {Promise<{OFFBOOKID: number|string, ACTION: string, STATUSID: number}>} Normalized manager decision result.
 */
export const processManagerAction = async ({ bookingId, action, rejReason, managerUserId }) => {
  const id = Number(bookingId);
  const { firstRow: row } = await callSP("CMSOFFPROCESSMANAGER", [
    id,
    action,
    rejReason || null,
    Number(managerUserId),
  ]);
  const nextStatus = action === "ACCEPT" ? 37 : 38;
  const actionLabel = action === "ACCEPT" ? "CONFIRMED" : "REJECTED";
  return {
    OFFBOOKID: row?.OFFBOOKID || id,
    ACTION: row?.ACTION || row?.ACTIONCODE || actionLabel,
    STATUSID: row?.STATUSID || nextStatus,
  };
};

// ============================================================
// 6. RESUBMISSION (EMPLOYEE)
// ============================================================

/**
 * Modifies and resubmits a rejected official booking using stored procedure `CMSOFFRESUBMITBOOKING`.
 * @param {Object} params - Resubmission payload.
 * @param {number|string} params.bookingId - Official booking ID.
 * @param {number|string|null} [params.newComboId] - Optional updated combo ID.
 * @param {string|null} [params.purpose] - Updated purpose.
 * @param {string|null} [params.venue] - Updated venue.
 * @param {string|null} [params.eventDateTimeIST] - Updated event datetime (`YYYY-MM-DD HH:mm:ss`).
 * @param {number|null} [params.quantity] - Updated combo quantity.
 * @param {number|null} [params.noOfPeople] - Updated attendee count.
 * @param {number|string|null} [params.approverId] - Updated approver user ID.
 * @param {number|string} params.userId - Resubmitting requester user ID.
 * @returns {Promise<Object|undefined>} Resubmitted booking row (`firstRow`) or `undefined`.
 */
export const resubmitOfficialBooking = async ({
  bookingId,
  newComboId,
  purpose,
  venue,
  eventDateTimeIST,
  quantity,
  noOfPeople,
  approverId,
  userId,
}) => {
  const { firstRow } = await callSP("CMSOFFRESUBMITBOOKING", [
    Number(bookingId),
    newComboId ? Number(newComboId) : null,
    purpose || null,
    venue || null,
    eventDateTimeIST || null,
    quantity ? Number(quantity) : null,
    noOfPeople ? Number(noOfPeople) : null,
    approverId ? Number(approverId) : null,
    Number(userId),
  ]);
  return firstRow || undefined;
};

// ============================================================
// 7. KITCHEN PREPARATION & CONFIRMED ORDERS FULFILLMENT
// ============================================================

/**
 * Lists confirmed official bookings with expanded combo item prep quantities using stored procedure `CMSOFFLISTCONFIRMED`.
 * @param {number|string} canteenId - Canteen ID.
 * @param {Object} [dateFilters={}] - Optional date range filters (`date`, `fromDate`, `toDate`).
 * @returns {Promise<Array<Object>>} Confirmed bookings (`CMSOFFLISTCONFIRMED`) enriched with `ITEMS` (`CMSOFFLSTCFMITM`).
 */
export const listConfirmedOfficialBookings = async (canteenId, { date, fromDate, toDate } = {}) => {
  const startDate = date || fromDate || null;
  const endDate = date || toDate || null;
  const params = [canteenId, startDate, endDate];

  return withConnection(async (conn) => {
    const { firstSet: bookings } = await conn.callSP("CMSOFFLISTCONFIRMED", params);
    if (!bookings?.length) {
      return [];
    }

    const { firstSet: items } = await conn.callSP("CMSOFFLSTCFMITM", params);

    const itemsByCombo = {};
    for (const it of items || []) {
      if (!itemsByCombo[it.OFFCOMBOID]) itemsByCombo[it.OFFCOMBOID] = [];
      itemsByCombo[it.OFFCOMBOID].push(it);
    }

    return bookings.map((b) => {
      const comboItems = itemsByCombo[b.OFFCOMBOID] || [];
      return {
        ...b,
        ITEMS: comboItems.map((ci) => ({
          ...ci,
          TOTAL_PREP_QTY: Number(ci.QTY || 1) * Number(b.QUANTITY || 1),
        })),
      };
    });
  });
};

/**
 * Retrieves aggregated kitchen preparation summary and per-dish order breakdown for a date using `CMSOFFGETKITCHENPREP`, `CMSOFFKPORDERS`, and `CMSOFFKPSTATS`.
 * @param {number|string} canteenId - Canteen ID.
 * @param {string} targetDate - Target date (`YYYY-MM-DD`).
 * @returns {Promise<Object>} Prep summary and `DISHES`.
 */
export const getOfficialKitchenPrepSummary = async (canteenId, targetDate) => {
  return withConnection(async (conn) => {
    const params = [canteenId, targetDate];
    const { firstSet: dishRows } = await conn.callSP("CMSOFFGETKITCHENPREP", params);
    const { firstSet: breakdownRows } = await conn.callSP("CMSOFFKPORDERS", params);
    const { firstSet: statsRows } = await conn.callSP("CMSOFFKPSTATS", params);

    const breakdownByDish = {};
    for (const row of breakdownRows || []) {
      if (!breakdownByDish[row.MENUITEMID]) breakdownByDish[row.MENUITEMID] = [];
      breakdownByDish[row.MENUITEMID].push(row);
    }

    const dishesWithOrders = (dishRows || []).map((d) => ({
      ...d,
      ITEMID: d.MENUITEMID,
      TOTAL_PREP_QTY: Number(d.TOTAL_PREP_QTY || 0),
      ORDER_COUNT: Number(d.ORDER_COUNT || 0),
      TOTAL_ORDERS_COUNT: Number(d.ORDER_COUNT || 0),
      PREP_STATUS: d.PREP_STATUS || "PENDING",
      ORDERS: breakdownByDish[d.MENUITEMID] || [],
    }));

    const totalEvents = Number(statsRows?.[0]?.TOTAL_EVENTS || 0);
    const totalServings = Number(statsRows?.[0]?.TOTAL_SERVINGS || 0);

    return {
      DATE: targetDate,
      TARGETDATE: targetDate,
      CANTEENID: Number(canteenId),
      TOTAL_BOOKINGS: totalEvents,
      TOTAL_PAX: totalServings,
      SUMMARY: statsRows?.[0] || {
        TOTAL_EVENTS: 0,
        TOTAL_SERVINGS: 0,
        TOTAL_ATTENDEES: 0,
        EARLIEST_EVENT: null,
      },
      DISHES: dishesWithOrders,
    };
  });
};

/**
 * Updates fulfillment status of a confirmed official booking using stored procedure `CMSOFFUPDATEFULFILLMENT`.
 * @param {number|string} bookingId - Official booking ID.
 * @param {string} status - Target fulfillment status.
 * @param {number|string} userId - Acting staff/manager user ID.
 * @returns {Promise<Object|null>} Updated fulfillment row (`firstRow`).
 */
export const updateBookingFulfillment = async (bookingId, status, userId) => {
  const { firstRow } = await callSP("CMSOFFUPDATEFULFILLMENT", [
    Number(bookingId),
    status,
    Number(userId),
  ]);
  return firstRow;
};

/**
 * Updates kitchen preparation status for a dish on a target date using stored procedure `CMSOFFUPDATEDISHPREP`.
 * @param {number|string} canteenId - Canteen ID.
 * @param {string} date - Target preparation date (`YYYY-MM-DD`).
 * @param {number|string} menuItemId - Menu item ID.
 * @param {string} status - Preparation status (`PENDING`, `PREPARING`, `READY`, etc.).
 * @param {number|string} userId - Acting staff/manager user ID.
 * @returns {Promise<Object|null>} Updated dish prep status row (`firstRow`).
 */
export const updateDishPrepStatus = async (canteenId, date, menuItemId, status, userId) => {
  const { firstRow } = await callSP("CMSOFFUPDATEDISHPREP", [
    Number(canteenId),
    date,
    Number(menuItemId),
    status.toUpperCase(),
    Number(userId),
  ]);
  return firstRow;
};

// ============================================================
// 8. CANTEEN & ENTITY RESOLUTION HELPERS (FOR RBAC & VALIDATION)
// ============================================================

/**
 * Retrieves official service header metadata using stored procedure `CMSOFFGETSERVICEHEADER`.
 * @param {number|string} serviceId - Official service ID.
 * @returns {Promise<Object|null>} Service header row (`firstRow`) or `null` for invalid ID.
 */
export const getServiceById = async (serviceId) => {
  const id = Number(serviceId);
  if (!id) return null;
  const { firstRow } = await callSP("CMSOFFGETSERVICEHEADER", [id]);
  return firstRow;
};

/**
 * Retrieves official combo header metadata using stored procedure `CMSOFFGETCOMBOHEADER`.
 * @param {number|string} comboId - Official combo ID.
 * @returns {Promise<Object|null>} Combo header row (`firstRow`) or `null` for invalid ID.
 */
export const getComboById = async (comboId) => {
  const id = Number(comboId);
  if (!id) return null;
  const { firstRow } = await callSP("CMSOFFGETCOMBOHEADER", [id]);
  return firstRow;
};

/**
 * Retrieves official booking header metadata using stored procedure `CMSOFFGETBOOKINGHEADER`.
 * @param {number|string} bookingId - Official booking ID.
 * @returns {Promise<Object|null>} Booking header row (`firstRow`) or `null` for invalid ID.
 */
export const getBookingHeaderById = async (bookingId) => {
  const id = Number(bookingId);
  if (!id) return null;
  const { firstRow } = await callSP("CMSOFFGETBOOKINGHEADER", [id]);
  return firstRow;
};

/**
 * Resolves the owning canteen ID for an official service via `CMSOFFGETSERVICEHEADER`.
 * @param {number|string} serviceId - Official service ID.
 * @returns {Promise<number|null>} Canteen ID or `null`.
 */
export const getCanteenIdByServiceId = async (serviceId) => {
  const service = await getServiceById(serviceId);
  return service?.CANTEENID || null;
};

/**
 * Resolves the owning canteen ID for an official combo via `CMSOFFGETCOMBOHEADER`.
 * @param {number|string} comboId - Official combo ID.
 * @returns {Promise<number|null>} Canteen ID or `null`.
 */
export const getCanteenIdByComboId = async (comboId) => {
  const combo = await getComboById(comboId);
  return combo?.CANTEENID || null;
};

/**
 * Resolves the owning canteen ID for an official booking via `CMSOFFGETBOOKINGHEADER`.
 * @param {number|string} bookingId - Official booking ID.
 * @returns {Promise<number|null>} Canteen ID or `null`.
 */
export const getCanteenIdByBookingId = async (bookingId) => {
  const booking = await getBookingHeaderById(bookingId);
  return booking?.CANTEENID || null;
};
