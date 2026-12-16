import dayjs from "dayjs";
import {
  BadRequestError,
  NotFoundError,
  ForbiddenError,
} from "../../common/errors/appError.js";
import { logger } from "../../utils/logger.js";
import {
  TIMEZONE_IST,
  getNowIST,
  toMySQLDateTime,
} from "../../utils/dateTime.js";
import { ROLES, STAFF_ROLES, hasCanteenRoleFor, canAccessCanteen } from "../../utils/roles.js";
import * as officialRepo from "./official.repository.js";

// Status IDs corresponding to CMS_STATUS seed
const STATUS = {
  ACTIVE: 10,
  DISABLED: 11,
  SUBMITTED: 35,
  PENDING_MANAGER: 36,
  CONFIRMED: 37,
  REJECTED: 38,
};

// ============================================================
// 1. SERVICES & COMBOS (CANTEEN MANAGER)
// ============================================================

/**
 * Lists official catering services for a canteen with their nested combos and items.
 * @param {number|string} canteenId - Canteen ID.
 * @param {number|string|null} [statusId=null] - Optional status ID filter.
 * @returns {Promise<Array<Object>>} Official services list.
 */
export const listServicesByCanteen = async (canteenId, statusId = null) => {
  return await officialRepo.listServicesByCanteen(canteenId, statusId);
};

/**
 * Retrieves detailed metadata, combos, and items for an official service.
 * @param {number|string} serviceId - Official service ID.
 * @returns {Promise<Object>} Official service details.
 */
export const getServiceDetails = async (serviceId) => {
  const service = await officialRepo.getServiceDetails(serviceId);
  if (!service) {
    throw new NotFoundError("Official Service not found");
  }
  return service;
};

/**
 * Creates a new official catering service.
 * @param {Object} serviceData - Service creation payload.
 * @param {number|string} userId - Acting manager user ID.
 * @returns {Promise<Object|null>} Newly created service details.
 */
export const createService = async (serviceData, userId) => {
  return await officialRepo.createService(serviceData, userId);
};

/**
 * Updates an existing official catering service.
 * @param {number|string} serviceId - Official service ID.
 * @param {Object} updateData - Service update payload.
 * @param {number|string} userId - Acting manager user ID.
 * @returns {Promise<Object|null>} Updated service details.
 */
export const updateService = async (serviceId, updateData, userId) => {
  return await officialRepo.updateService(serviceId, updateData, userId);
};

/**
 * Creates a catering combo under an official service.
 * @param {Object} comboData - Combo creation payload.
 * @param {number|string} userId - Acting manager user ID.
 * @returns {Promise<number|undefined>} Created `OFFCOMBOID`.
 */
export const createCombo = async (comboData, userId) => {
  return await officialRepo.createCombo(comboData, userId);
};

/**
 * Updates an existing catering combo.
 * @param {number|string} comboId - Official combo ID.
 * @param {Object} updateData - Combo update payload.
 * @param {number|string} userId - Acting manager user ID.
 * @returns {Promise<boolean>} True when updated.
 */
export const updateCombo = async (comboId, updateData, userId) => {
  return await officialRepo.updateCombo(comboId, updateData, userId);
};

/**
 * Deletes/deactivates a catering combo.
 * @param {number|string} comboId - Official combo ID.
 * @param {number|string} userId - Acting manager user ID.
 * @returns {Promise<boolean>} True when deleted.
 */
export const deleteCombo = async (comboId, userId) => {
  return await officialRepo.deleteCombo(comboId, userId);
};

/**
 * Lists menu items available for official catering combos.
 * @param {number|string|null} [canteenId] - Optional canteen ID filter.
 * @returns {Promise<Array<Object>>} Available menu items with unit prices.
 */
export const listAvailableMenuItems = async (canteenId) => {
  return await officialRepo.listAvailableMenuItems(canteenId);
};

// ============================================================
// 2. LEVEL MAPPINGS & APPROVER ELIGIBILITY
// ============================================================

/**
 * Lists employee-to-approver-level mappings.
 * @returns {Promise<Array<Object>>} Level mapping records.
 */
export const listLevelMappings = async () => {
  return await officialRepo.listLevelMappings();
};

/**
 * Creates or updates an employee approval level mapping.
 * @param {Object} data - Mapping payload (`EMPLEVEL`, `APPRLVL`, `ISACTIVE`).
 * @param {number|string} userId - Acting administrator user ID.
 * @returns {Promise<Array<Object>>} Updated level mapping list.
 */
export const upsertLevelMapping = async (data, userId) => {
  return await officialRepo.upsertLevelMapping(data, userId);
};

/**
 * Lists eligible approvers for an approval tier, excluding the requester.
 * @param {string|null} apprLvl - Optional approval tier (`L1` or `L2`).
 * @param {number|string|null} requesterUserId - Requester user ID.
 * @returns {Promise<Array<Object>>} Eligible approver records.
 */
export const getEligibleApprovers = async (apprLvl, requesterUserId) => {
  return await officialRepo.getEligibleApprovers(apprLvl, requesterUserId);
};

// ============================================================
// 3. BOOKING CREATION & NUMBER GENERATION (EMPLOYEE)
// ============================================================

/**
 * Validates eligibility, cutoff lead time, approver tier, and pricing before creating an official catering booking.
 * @param {Object} bookingData - Official booking payload.
 * @param {Object} user - Authenticated requester user context.
 * @returns {Promise<Object>} Created official booking summary.
 */
export const createOfficialBooking = async (bookingData, user) => {
  const {
    CANTEENID,
    OFFSERVID,
    OFFCOMBOID,
    PURPOSE,
    VENUE,
    EVENTDATETIME,
    QUANTITY,
    NOOFPEOPLE,
    APPRLVL,
    APPROVERID,
  } = bookingData;

  // 1. Permanent Employee Verification
  if (user.CTYPECODE !== "PRM") {
    throw new ForbiddenError("Only permanent employees can create Official Bookings");
  }

  // 2. Self-Approval Prevention
  if (Number(APPROVERID) === Number(user.USERID)) {
    throw new BadRequestError("Self-approval is not allowed. Please select another eligible approver.");
  }

  // 3. Check service, approval level and cutoff
  const service = await officialRepo.getServiceById(OFFSERVID);
  if (!service || service.STATUSID !== STATUS.ACTIVE) {
    throw new BadRequestError("The requested Official Service is not active or does not exist");
  }

  // Verify approver eligibility against service required level
  const approver = await officialRepo.getApproverLevel(APPROVERID);
  const approverTier = approver?.APPRLVL;
  if (!approverTier) {
    throw new BadRequestError("Selected approver is not mapped to an active approval level");
  }
  if (service.REQAPPRLVL === "L2" && approverTier !== "L2") {
    throw new BadRequestError("This service requires Level 2 approval. You must select a Level 2 approver.");
  }

  const eventDateTimeIST = toMySQLDateTime(EVENTDATETIME);
  const eventTime = dayjs.tz(eventDateTimeIST, TIMEZONE_IST).valueOf();
  const leadTimeHours = (eventTime - getNowIST().valueOf()) / (1000 * 60 * 60);

  if (leadTimeHours < service.CUTOFFHOURS) {
    throw new BadRequestError(
      `Booking cutoff violation: ${service.SERVNAME} requires at least ${service.CUTOFFHOURS} hours notice prior to the event.`
    );
  }

  // 4. Validate combo and price calculation
  // Formula: Total = (Quantity * Gross Price) + Handling Charges
  const combo = await officialRepo.getComboById(OFFCOMBOID);
  if (!combo || combo.STATUSID !== STATUS.ACTIVE || Number(combo.OFFSERVID) !== Number(OFFSERVID)) {
    throw new BadRequestError("The selected combo is not active or does not belong to this service");
  }

  const grossUnitPrice = Number(combo.GROSSPRICE !== undefined && combo.GROSSPRICE !== null ? combo.GROSSPRICE : combo.COMBOPRICE);
  const handlingCharge = Number(combo.HANDLINGCHARGE || 0);
  const totalAmount = Number(((Number(QUANTITY) * grossUnitPrice) + handlingCharge).toFixed(2));

  // 5. Execute transactional insert via repository
  const result = await officialRepo.createOfficialBooking({
    canteenId: CANTEENID,
    offServId: OFFSERVID,
    offComboId: OFFCOMBOID,
    customerId: user.CUSTOMERID,
    userId: user.USERID,
    purpose: PURPOSE,
    venue: VENUE,
    eventDateTimeIST,
    quantity: QUANTITY,
    noOfPeople: NOOFPEOPLE,
    apprLvl: APPRLVL || approverTier,
    approverId: APPROVERID,
    grossUnitPrice,
    handlingCharge,
    totalAmount,
  });

  logger.info({ bookingId: result.OFFBOOKID, bookNo: result.BOOKNO, userId: user.USERID }, "Official booking created successfully");

  return result;
};

/**
 * Retrieves an official booking with items and workflow history, enforcing requester/approver/staff access when `user` is supplied.
 * @param {number|string} bookingId - Official booking ID.
 * @param {Object|null} [user=null] - Optional authenticated user context for RBAC check.
 * @returns {Promise<Object>} Official booking details with `ITEMS` and `HISTORY`.
 */
export const getOfficialBookingById = async (bookingId, user = null) => {
  const booking = await officialRepo.getOfficialBookingById(bookingId);
  if (!booking) {
    throw new NotFoundError("Official Booking not found");
  }

  if (user) {
    const isRequester =
      (user.USERID && Number(booking.BOOKEDBY) === Number(user.USERID)) ||
      (user.CUSTOMERID && Number(booking.CUSTOMERID) === Number(user.CUSTOMERID));
    const isAssignedApprover =
      user.USERID && Number(booking.APPROVERID) === Number(user.USERID);
    const isAuthorizedCanteenOrAdmin = canAccessCanteen(
      user,
      booking.CANTEENID,
      STAFF_ROLES
    );

    if (!isRequester && !isAssignedApprover && !isAuthorizedCanteenOrAdmin) {
      throw new ForbiddenError("You do not have permission to view this official booking");
    }
  }

  return booking;
};

/**
 * Lists official catering bookings submitted by a customer.
 * @param {number|string} customerId - Customer ID.
 * @returns {Promise<Array<Object>>} Official booking rows.
 */
export const listMyOfficialBookings = async (customerId, user = null) => {
  if (user && user.CTYPECODE !== "PRM") {
    throw new ForbiddenError("Only permanent employees can access personal Official Bookings");
  }
  return await officialRepo.listMyOfficialBookings(customerId);
};

// ============================================================
// 4. APPROVER WORKFLOW
// ============================================================

/**
 * Lists official catering requests assigned to an approver.
 * @param {number|string} approverUserId - Approver user ID.
 * @returns {Promise<Array<Object>>} Assigned official approval rows.
 */
export const listAssignedApprovals = async (approverUserId) => {
  return await officialRepo.listAssignedApprovals(approverUserId);
};

/**
 * Processes an approver decision (`APPROVE`/`FORWARD` or `REJECT`) on a submitted official booking.
 * @param {Object} params - Approver action payload.
 * @param {number|string} params.bookingId - Official booking ID.
 * @param {string} params.action - Action (`APPROVE`, `FORWARD`, or `REJECT`).
 * @param {string|null} [params.rejReason] - Rejection reason if rejecting.
 * @param {number|string} params.approverUserId - Acting approver user ID.
 * @returns {Promise<{OFFBOOKID: number|string, ACTION: string, STATUSID: number}>} Workflow transition result.
 */
export const processApproverAction = async ({ bookingId, action, rejReason, approverUserId }) => {
  const booking = await officialRepo.getBookingHeaderById(bookingId);
  if (!booking) {
    throw new NotFoundError("Official Booking not found");
  }

  if (Number(booking.APPROVERID) !== Number(approverUserId)) {
    throw new ForbiddenError("You are not the designated approver for this booking");
  }

  if (booking.STATUSID !== STATUS.SUBMITTED) {
    throw new BadRequestError("This booking is no longer pending approver action");
  }

  const result = await officialRepo.processApproverAction({
    bookingId,
    action,
    rejReason,
    approverUserId,
  });

  logger.info({ bookingId, action, approverUserId }, "Approver processed official booking");

  return result;
};

// ============================================================
// 5. CANTEEN MANAGER WORKFLOW
// ============================================================

/**
 * Lists official bookings pending Canteen Manager confirmation for a canteen.
 * @param {number|string} canteenId - Canteen ID.
 * @returns {Promise<Array<Object>>} Pending manager booking rows.
 */
export const listManagerPendingBookings = async (canteenId) => {
  return await officialRepo.listManagerPendingBookings(canteenId);
};

/**
 * Processes a Canteen Manager confirmation or rejection for an official booking.
 * @param {Object} params - Manager action payload.
 * @param {number|string} params.bookingId - Official booking ID.
 * @param {string} params.action - Action (`ACCEPT` or `REJECT`).
 * @param {string|null} [params.rejReason] - Rejection reason if rejecting.
 * @param {number|string} params.managerUserId - Acting manager user ID.
 * @param {Array<Object>} params.canteenRoles - Authenticated user's canteen role assignments.
 * @returns {Promise<{OFFBOOKID: number|string, ACTION: string, STATUSID: number}>} Manager decision result.
 */
export const processManagerAction = async ({ bookingId, action, rejReason, managerUserId, canteenRoles }) => {
  const booking = await officialRepo.getBookingHeaderById(bookingId);
  if (!booking) {
    throw new NotFoundError("Official Booking not found");
  }

  // Check manager canteen authorization
  const isAuthorized = hasCanteenRoleFor({ CANTEENROLES: canteenRoles }, booking.CANTEENID, ROLES.CNTMGR);
  if (!isAuthorized) {
    throw new ForbiddenError("You are not authorized to manage bookings for this canteen");
  }

  if (booking.STATUSID !== STATUS.PENDING_MANAGER) {
    throw new BadRequestError("This booking is not awaiting Canteen Manager confirmation");
  }

  const result = await officialRepo.processManagerAction({
    bookingId,
    action,
    rejReason,
    managerUserId,
  });

  logger.info({ bookingId, action, managerUserId }, "Canteen manager processed official booking");

  return result;
};

// ============================================================
// 6. RESUBMISSION (EMPLOYEE)
// ============================================================

/**
 * Modifies and resubmits a rejected official booking after re-verifying approver tier and cutoff lead time.
 * @param {number|string} bookingId - Official booking ID.
 * @param {Object} updatedData - Updated booking fields.
 * @param {Object} user - Authenticated requester user context.
 * @returns {Promise<Object>} Updated official booking details.
 */
export const resubmitOfficialBooking = async (bookingId, updatedData, user) => {
  if (user?.CTYPECODE !== "PRM") {
    throw new ForbiddenError("Only permanent employees can resubmit Official Bookings");
  }

  const booking = await officialRepo.getBookingHeaderById(bookingId);
  if (!booking) {
    throw new NotFoundError("Official Booking not found");
  }

  if (Number(booking.BOOKEDBY) !== Number(user.USERID)) {
    throw new ForbiddenError("You can only resubmit your own bookings");
  }

  if (booking.STATUSID !== STATUS.REJECTED) {
    throw new BadRequestError("Only rejected bookings can be modified and resubmitted");
  }

  // New values or existing fallbacks
  const newEventTimeStr = updatedData.EVENTDATETIME || booking.EVENTDATETIME;
  const newApproverId = updatedData.APPROVERID || booking.APPROVERID;
  const newComboId = updatedData.OFFCOMBOID || booking.OFFCOMBOID;
  const newQty = updatedData.QUANTITY !== undefined ? Number(updatedData.QUANTITY) : Number(booking.QUANTITY);

  // Self-approval prevention
  if (Number(newApproverId) === Number(user.USERID)) {
    throw new BadRequestError("Self-approval is not allowed. Please select another eligible approver.");
  }

  // Verify approver tier
  const approver = await officialRepo.getApproverLevel(newApproverId);
  const approverTier = approver?.APPRLVL;
  if (!approverTier) {
    throw new BadRequestError("Selected approver is not mapped to an active approval level");
  }

  const service = await officialRepo.getServiceById(booking.OFFSERVID);
  if (service?.REQAPPRLVL === "L2" && approverTier !== "L2") {
    throw new BadRequestError("This service requires Level 2 approval. You must select a Level 2 approver.");
  }

  // Cutoff validation
  const eventDateTimeIST = toMySQLDateTime(newEventTimeStr);
  const eventTime = dayjs.tz(eventDateTimeIST, TIMEZONE_IST).valueOf();
  const leadTimeHours = (eventTime - getNowIST().valueOf()) / (1000 * 60 * 60);
  if (leadTimeHours < (service?.CUTOFFHOURS || 24)) {
    throw new BadRequestError(
      `Booking cutoff violation: ${service?.SERVNAME || "This service"} requires at least ${service?.CUTOFFHOURS || 24} hours notice prior to event.`
    );
  }

  await officialRepo.resubmitOfficialBooking({
    bookingId,
    newComboId,
    purpose: updatedData.PURPOSE || booking.PURPOSE,
    venue: updatedData.VENUE || booking.VENUE,
    eventDateTimeIST,
    quantity: newQty,
    noOfPeople: updatedData.NOOFPEOPLE || booking.NOOFPEOPLE,
    approverId: newApproverId,
    userId: user.USERID,
  });

  logger.info({ bookingId, userId: user.USERID }, "Official booking resubmitted");

  return await getOfficialBookingById(bookingId);
};

// ============================================================
// 7. KITCHEN PREPARATION & CONFIRMED ORDERS FULFILLMENT
// ============================================================

/**
 * Lists confirmed official bookings for kitchen preparation within optional date filters.
 * @param {number|string} canteenId - Canteen ID.
 * @param {Object} [dateFilters={}] - Optional `date`, `fromDate`, and `toDate` filters.
 * @returns {Promise<Array<Object>>} Confirmed official bookings with combo items.
 */
export const listConfirmedOfficialBookings = async (canteenId, { date, fromDate, toDate } = {}) => {
  return await officialRepo.listConfirmedOfficialBookings(canteenId, { date, fromDate, toDate });
};

/**
 * Retrieves aggregated kitchen preparation summary and dish breakdown for a date.
 * @param {number|string} canteenId - Canteen ID.
 * @param {string} targetDate - Target date (`YYYY-MM-DD`).
 * @returns {Promise<Object>} Kitchen prep summary and dish list.
 */
export const getOfficialKitchenPrepSummary = async (canteenId, targetDate) => {
  return await officialRepo.getOfficialKitchenPrepSummary(canteenId, targetDate);
};

/**
 * Updates fulfillment status for a confirmed official booking after verifying canteen staff access.
 * @param {number|string} bookingId - Official booking ID.
 * @param {string} status - Target fulfillment status.
 * @param {Object} user - Authenticated staff/manager user context.
 * @returns {Promise<Object|null>} Updated fulfillment row.
 */
export const updateBookingFulfillmentService = async (bookingId, status, user) => {
  const booking = await officialRepo.getBookingHeaderById(bookingId);
  if (!booking) {
    throw new NotFoundError("Official Booking not found");
  }

  // Ensure user has role for this canteen if not admin
  if (!canAccessCanteen(user, booking.CANTEENID, STAFF_ROLES)) {
    throw new ForbiddenError("You are not authorized to update fulfillment for this canteen");
  }

  return await officialRepo.updateBookingFulfillment(bookingId, status, user.USERID);
};

/**
 * Updates kitchen preparation status for a dish on a given date after verifying canteen staff access.
 * @param {Object} params - Dish prep status payload (`CANTEENID`, `DATE`, `MENUITEMID`, `STATUS`).
 * @param {Object} user - Authenticated staff/manager user context.
 * @returns {Promise<Object|null>} Updated dish prep status row.
 */
export const updateDishPrepStatusService = async ({ CANTEENID, DATE, MENUITEMID, STATUS }, user) => {
  // Ensure user has role for this canteen if not admin
  if (!canAccessCanteen(user, CANTEENID, STAFF_ROLES)) {
    throw new ForbiddenError("You are not authorized to update dish prep status for this canteen");
  }

  return await officialRepo.updateDishPrepStatus(CANTEENID, DATE, MENUITEMID, STATUS, user.USERID);
};

// ============================================================
// 8. CANTEEN & ENTITY RESOLUTION HELPERS (FOR RBAC & VALIDATION)
// ============================================================

/**
 * Resolves the canteen ID owning an official service.
 * @param {number|string} serviceId - Official service ID.
 * @returns {Promise<number|null>} Canteen ID or `null`.
 */
export const getCanteenIdByServiceId = async (serviceId) => {
  return await officialRepo.getCanteenIdByServiceId(serviceId);
};

/**
 * Resolves the canteen ID owning an official combo.
 * @param {number|string} comboId - Official combo ID.
 * @returns {Promise<number|null>} Canteen ID or `null`.
 */
export const getCanteenIdByComboId = async (comboId) => {
  return await officialRepo.getCanteenIdByComboId(comboId);
};

/**
 * Resolves the canteen ID owning an official booking.
 * @param {number|string} bookingId - Official booking ID.
 * @returns {Promise<number|null>} Canteen ID or `null`.
 */
export const getCanteenIdByBookingId = async (bookingId) => {
  return await officialRepo.getCanteenIdByBookingId(bookingId);
};

/**
 * Retrieves official service header metadata by ID.
 * @param {number|string} serviceId - Official service ID.
 * @returns {Promise<Object|null>} Service header row or `null`.
 */
export const getServiceById = async (serviceId) => {
  return await officialRepo.getServiceById(serviceId);
};

/**
 * Retrieves official combo header metadata by ID.
 * @param {number|string} comboId - Official combo ID.
 * @returns {Promise<Object|null>} Combo header row or `null`.
 */
export const getComboById = async (comboId) => {
  return await officialRepo.getComboById(comboId);
};

/**
 * Retrieves official booking header metadata by ID.
 * @param {number|string} bookingId - Official booking ID.
 * @returns {Promise<Object|null>} Booking header row or `null`.
 */
export const getBookingHeaderById = async (bookingId) => {
  return await officialRepo.getBookingHeaderById(bookingId);
};
