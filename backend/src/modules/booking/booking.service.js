import * as bookingRepository from "./booking.repository.js";
import * as daymenuService from "../daymenu/daymenu.service.js";
import { getResourceCanteenId } from "../canteen/canteen.service.js";
import { BadRequestError, NotFoundError, ForbiddenError } from "../../common/errors/appError.js";
import { isPastCutoff, toMySQLDate, getTodayIST, getYesterdayIST } from "../../utils/dateTime.js";
import { env } from "../../config/env.js";
import {
  ROLES,
  STAFF_ROLES,
  isSysAdmin,
  hasAnyCanteenRole,
  getUserCanteenIds,
  canAccessCanteen,
  getDefaultCanteenId,
} from "../../utils/roles.js";
/**
 * Ensures the caller owns the booking (CUSTOMERID/BOOKEDBY) or holds a canteen staff/manager/SYSADM
 * role for the booking's canteen.
 */
const assertCanAccessBooking = (booking, user, action = "access") => {
  if (!user) return;

  const isOwner =
    (user.CUSTOMERID && Number(booking?.HEADER?.CUSTOMERID) === Number(user.CUSTOMERID)) ||
    (user.USERID && Number(booking?.HEADER?.BOOKEDBY) === Number(user.USERID));
  if (isOwner) return;

  const canteenId = booking?.HEADER?.CANTEENID ? Number(booking.HEADER.CANTEENID) : null;
  const isAuthorizedStaff = canteenId
    ? canAccessCanteen(user, canteenId, STAFF_ROLES)
    : isSysAdmin(user);

  if (!isAuthorizedStaff) {
    throw new ForbiddenError(`You do not have permission to ${action} this booking`);
  }
};

/**
 * Finds an active pre-booking (`STATUSID = 30`, `'CRT'`) for a customer in a specific canteen, service, and serving date.
 *
 * @param {object} params - Context lookup parameters
 * @param {number} params.customerId - Customer ID
 * @param {number|null} params.canteenId - Canteen ID
 * @param {number} params.serviceId - Meal service ID
 * @param {string|Date} params.serviceDate - Serving date
 * @returns {Promise<{HEADER: object, ITEMS: Array<object>}|null>} Active booking header and items, or `null` if none exists
 */
export const getActiveBookingForContext = async ({
  customerId,
  canteenId,
  serviceId,
  serviceDate,
}) => {
  return await bookingRepository.getActiveBookingContext({
    customerId,
    canteenId,
    serviceId,
    serviceDate: toMySQLDate(serviceDate),
  });
};

/**
 * Incrementally adds a new item to an existing active booking before `BOOKUNTIL`.
 *
 * @param {object} params - Item addition parameters
 * @param {number|string} params.bookingId - Target booking ID
 * @param {number|string} params.dayMenuId - Day menu item ID
 * @param {number|string} params.qty - Quantity to add
 * @param {number} params.userId - Acting user ID
 * @param {number} [params.customerId] - Customer ID for ownership fallback when `user` is omitted
 * @param {string} [params.ctypeCode] - Customer type code
 * @param {object|null} [params.user=null] - Authenticated user object
 * @returns {Promise<object>} Added item summary and refreshed booking totals
 */
export const addBookingItemIncremental = async ({
  bookingId,
  dayMenuId,
  qty,
  userId,
  customerId,
  ctypeCode,
  user = null,
}) => {
  const bookingInfo = await bookingRepository.getBooking(bookingId);
  if (!bookingInfo || !bookingInfo.HEADER) {
    throw new NotFoundError("Booking not found");
  }
  if (user) {
    assertCanAccessBooking(bookingInfo, user, "modify");
  } else if (customerId && Number(bookingInfo.HEADER.CUSTOMERID) !== Number(customerId)) {
    throw new ForbiddenError("You do not have permission to modify this booking");
  }

  await bookingRepository.addBookingItemIncremental({
    bookingId: Number(bookingId),
    dayMenuId: Number(dayMenuId),
    qty: Number(qty),
    userId: Number(userId),
    remarks: `Added item (Qty: ${qty})`,
  });

  const refreshed = await bookingRepository.getBooking(bookingId);
  const addedItem = (refreshed.ITEMS || []).find((i) => Number(i.DAYMENUID) === Number(dayMenuId));

  return {
    BOOKITEMID: addedItem?.BOOKITEMID,
    BOOKID: Number(bookingId),
    DAYMENUID: Number(dayMenuId),
    QTY: addedItem?.QTY || Number(qty),
    RATE: Number(addedItem?.RATE || 0),
    AMOUNT: Number(addedItem?.AMOUNT || 0),
    STATUSID: 30,
    STATUSCODE: "CRT",
    TOTALITEMS: refreshed.HEADER.TOTALITEMS,
    TOTALQTY: refreshed.HEADER.TOTALQTY,
    TOTALAMOUNT: refreshed.HEADER.TOTALAMOUNT,
  };
};

/**
 * Incrementally modifies quantity of an existing active booking item before `BOOKUNTIL`.
 *
 * @param {object} params - Quantity update parameters
 * @param {number|string} params.bookingId - Target booking ID
 * @param {number|string} params.itemId - Booking item ID
 * @param {number|string} params.qty - Updated quantity
 * @param {number} params.userId - Acting user ID
 * @param {number} [params.customerId] - Customer ID for ownership fallback when `user` is omitted
 * @param {string} [params.ctypeCode] - Customer type code
 * @param {object|null} [params.user=null] - Authenticated user object
 * @returns {Promise<object>} Updated item details and refreshed booking totals
 */
export const updateBookingItemQtyIncremental = async ({
  bookingId,
  itemId,
  qty,
  userId,
  customerId,
  ctypeCode,
  user = null,
}) => {
  const bookingInfo = await bookingRepository.getBooking(bookingId);
  if (!bookingInfo || !bookingInfo.HEADER) {
    throw new NotFoundError("Booking not found");
  }
  if (user) {
    assertCanAccessBooking(bookingInfo, user, "modify");
  } else if (customerId && Number(bookingInfo.HEADER.CUSTOMERID) !== Number(customerId)) {
    throw new ForbiddenError("You do not have permission to modify this booking");
  }

  await bookingRepository.updateBookingItemQtyIncremental({
    itemId: Number(itemId),
    qty: Number(qty),
    userId: Number(userId),
    remarks: `Updated quantity to ${qty}`,
  });

  const refreshed = await bookingRepository.getBooking(bookingId);
  const updatedItem = (refreshed.ITEMS || []).find((i) => Number(i.BOOKITEMID) === Number(itemId));

  return {
    BOOKITEMID: Number(itemId),
    BOOKID: Number(bookingId),
    QTY: updatedItem?.QTY || Number(qty),
    RATE: Number(updatedItem?.RATE || 0),
    AMOUNT: Number(updatedItem?.AMOUNT || 0),
    STATUSID: updatedItem?.STATUSID || 30,
    STATUSCODE: updatedItem?.STATUSCODE || "CRT",
    TOTALITEMS: refreshed.HEADER.TOTALITEMS,
    TOTALQTY: refreshed.HEADER.TOTALQTY,
    TOTALAMOUNT: refreshed.HEADER.TOTALAMOUNT,
  };
};

/**
 * Incrementally cancels an existing booking item (soft-cancel, `STATUSID = 33`) before `BOOKUNTIL`.
 * If all items become cancelled, auto-cancels the booking header and clears `CMS_PBACTIVE`.
 *
 * @param {object} params - Item cancellation parameters
 * @param {number|string} params.bookingId - Target booking ID
 * @param {number|string} params.itemId - Booking item ID
 * @param {string|null} [params.cancelReason=null] - Cancellation reason
 * @param {number} params.userId - Acting user ID
 * @param {number} [params.customerId] - Customer ID for ownership fallback when `user` is omitted
 * @param {string} [params.ctypeCode] - Customer type code
 * @param {object|null} [params.user=null] - Authenticated user object
 * @returns {Promise<object>} Cancellation status and refreshed booking totals
 */
export const cancelBookingItemIncremental = async ({
  bookingId,
  itemId,
  cancelReason = null,
  userId,
  customerId,
  ctypeCode,
  user = null,
}) => {
  const bookingInfo = await bookingRepository.getBooking(bookingId);
  if (!bookingInfo || !bookingInfo.HEADER) {
    throw new NotFoundError("Booking not found");
  }
  if (user) {
    assertCanAccessBooking(bookingInfo, user, "modify");
  } else if (customerId && Number(bookingInfo.HEADER.CUSTOMERID) !== Number(customerId)) {
    throw new ForbiddenError("You do not have permission to modify this booking");
  }

  const result = await bookingRepository.cancelBookingItemIncremental({
    itemId: Number(itemId),
    userId: Number(userId),
    remarks: cancelReason || "Cancelled by customer",
  });

  const refreshed = await bookingRepository.getBooking(bookingId);
  const isBookingCancelled = result?.RESULT === "BOOKING_CANCELLED" || refreshed?.HEADER?.STATUSCODE === "CAN";

  return {
    BOOKITEMID: Number(itemId),
    BOOKID: Number(bookingId),
    STATUSID: 33,
    STATUSCODE: "CAN",
    BOOKING_CANCELLED: isBookingCancelled,
    TOTALITEMS: isBookingCancelled ? 0 : refreshed?.HEADER?.TOTALITEMS || 0,
    TOTALQTY: isBookingCancelled ? 0 : refreshed?.HEADER?.TOTALQTY || 0,
    TOTALAMOUNT: isBookingCancelled ? 0 : refreshed?.HEADER?.TOTALAMOUNT || 0,
  };
};

/**
 * Fetches published menu items and holidays for a weekly date range.
 *
 * @param {object} params - Range parameters
 * @param {number|string} params.canteenId - Canteen ID
 * @param {string} params.startDate - Start date (`YYYY-MM-DD`)
 * @param {string} params.endDate - End date (`YYYY-MM-DD`)
 * @param {string} [params.ctypeCode="VIS"] - Customer type code for pricing
 * @returns {Promise<{menuItems: Array<object>, holidays: Array<object>}>} Published menu rows and holiday records
 */
export const getWeeklyPublishedMenuRaw = async ({ canteenId, startDate, endDate, ctypeCode }) => {
  const [menuRows, holidayRows] = await Promise.all([
    bookingRepository.getWeeklyMenuRange({
      canteenId,
      startDate,
      endDate,
      ctypeCode: ctypeCode || "VIS",
    }),
    bookingRepository.getHolidaysInRange(startDate, endDate),
  ]);

  return {
    menuItems: menuRows || [],
    holidays: holidayRows || [],
  };
};

/**
 * Fetches existing non-cancelled bookings for a customer in a date range.
 *
 * @param {object} params - Range parameters
 * @param {number} params.customerId - Customer ID
 * @param {string} params.startDate - Start date (`YYYY-MM-DD`)
 * @param {string} params.endDate - End date (`YYYY-MM-DD`)
 * @returns {Promise<Array<object>>} Existing booking summary rows
 */
export const getExistingBookingsInRange = async ({ customerId, startDate, endDate }) => {
  return await bookingRepository.getExistingBookingsInRange({
    customerId,
    startDate,
    endDate,
  });
};

/**
 * Resolves active bookings by RFID access key hash.
 *
 * @param {string} rfidHash - Scanned RFID hash or UID
 * @param {number|null} [serviceId=null] - Optional service ID filter
 * @returns {Promise<Array<object>>} Active bookings for today, or an empty array if no customer matches
 */
export const getBookingsByRfid = async (rfidHash, serviceId = null) => {
  // 1. Validate the RFID access key to get the customer
  const customer = await bookingRepository.validateAccessKey(rfidHash);
  if (!customer?.CUSTOMERID) {
    return [];
  }

  // 2. Fetch active ('CRT') bookings for today
  return await bookingRepository.getTodayActiveBookings(customer.CUSTOMERID, serviceId);
};

// ===========================================================================
// CORE SERVICE WORKFLOWS
// ===========================================================================

/**
 * Fetches a single booking by ID after verifying caller ownership or canteen staff access.
 *
 * @param {number|string} bookingId - Booking ID
 * @param {object|null} [user=null] - Authenticated user object for authorization check
 * @returns {Promise<{HEADER: object, ITEMS: Array<object>}>} Booking header and items
 */
export const getBooking = async (bookingId, user = null) => {
  const booking = await bookingRepository.getBooking(bookingId);
  if (!booking.HEADER) {
    throw new NotFoundError("Booking not found");
  }

  assertCanAccessBooking(booking, user, "view");

  return booking;
};

/**
 * Fetches an active pre-booking for the given customer, canteen, service, and date.
 *
 * @param {object} params - Context parameters
 * @param {number} params.customerId - Customer ID
 * @param {number|null} params.canteenId - Canteen ID
 * @param {number} params.serviceId - Meal service ID
 * @param {string|Date} params.serviceDate - Service date
 * @returns {Promise<{HEADER: object, ITEMS: Array<object>}|null>} Active booking header and items, or `null`
 */
export const getActiveBooking = async ({ customerId, canteenId, serviceId, serviceDate }) => {
  const activeBooking = await getActiveBookingForContext({
    customerId,
    canteenId,
    serviceId,
    serviceDate,
  });

  return activeBooking;
};

async function fetchBookingsWithCanteenFilter(filters) {
  return await bookingRepository.listBookings(filters);
}

/**
 * Lists bookings scoped by the caller's role (personal bookings for customers, canteen-scoped for staff,
 * unrestricted for SYSADM) with optional customer-history pagination.
 *
 * @param {object} filters - Query filters and optional `page`/`pageSize` pagination fields
 * @param {object|null} [user=null] - Authenticated user object
 * @returns {Promise<Array<object>|{rows: Array<object>, pagination: object}>} Booking list or paginated result
 */
export const listBookings = async (filters, user = null) => {
  const finalFilters = { ...filters };
  const hasCanteenRole = hasAnyCanteenRole(user);
  const isAdmin = isSysAdmin(user);

  // Only restrict to personal customerId if user is purely a customer (no canteen staff/admin privileges)
  if (!hasCanteenRole && !isAdmin && user && user.CUSTOMERID) {
    finalFilters.PCUSTOMERID = user.CUSTOMERID;
  }

  // If user has canteen staff/manager role, enforce/validate canteen access
  if (hasCanteenRole && !isAdmin) {
    const userCanteenIds = getUserCanteenIds(user);
    if (finalFilters.PCANTEENID) {
      if (!userCanteenIds.includes(Number(finalFilters.PCANTEENID))) {
        throw new ForbiddenError("Access denied: You do not have permissions for this canteen");
      }
    } else {
      // Default to their primary / first assigned canteen if not specified
      finalFilters.PCANTEENID = userCanteenIds[0] || null;
    }
  }

  // If pagination is requested for customer booking history
  if (finalFilters.page || finalFilters.pageSize) {
    const customerId = finalFilters.PCUSTOMERID || finalFilters.customerId;
    if (customerId) {
      const pageNum = Number(finalFilters.page) || 1;
      const pageSizeNum = Number(finalFilters.pageSize) || 10;

      const rows = await bookingRepository.listBookingHistory({
        customerId,
        startDate: finalFilters.PSTARTDATE || finalFilters.startDate || null,
        endDate: finalFilters.PENDDATE || finalFilters.endDate || null,
        statusCode: finalFilters.PSTATUS || finalFilters.status || null,
        page: pageNum,
        pageSize: pageSizeNum,
      });

      const totalRows = Number(rows[0]?.TOTALROWS || 0);
      const limit = Number(rows[0]?.PAGESIZE || pageSizeNum);
      const totalPages = Number(rows[0]?.TOTALPAGES || (totalRows > 0 ? Math.ceil(totalRows / limit) : 1));
      const currentPage = Number(rows[0]?.CURRENTPAGE || pageNum);

      return {
        rows,
        pagination: {
          totalRows,
          currentPage,
          pageSize: limit,
          totalPages,
        },
      };
    }
  }

  return await fetchBookingsWithCanteenFilter(finalFilters);
};

/**
 * Fetches kitchen preparation quantities for a day slot.
 *
 * @param {number|string} daySlotId - Day slot ID
 * @returns {Promise<Array<object>>} Kitchen prep rows
 */
export const fetchKitchenPrep = async (daySlotId, user = null) => {
  if (user) {
    const canteenId = await getResourceCanteenId("DAYSLOT", daySlotId);
    if (canteenId && !canAccessCanteen(user, canteenId, STAFF_ROLES)) {
      throw new ForbiddenError("You are not assigned to this canteen's kitchen preparation data");
    }
  }
  return await bookingRepository.getKitchenPrep(daySlotId);
};

/**
 * Validates `BOOKUNTIL` cutoffs and creates a new booking.
 *
 * @param {object} data - Validated booking creation payload
 * @param {object} user - Authenticated user placing the booking
 * @returns {Promise<object|null>} Created booking summary row
 */
export const createBooking = async (data, user) => {
  const isStaffOrAdmin = isSysAdmin(user) || hasAnyCanteenRole(user, STAFF_ROLES);
  const customerId = user?.CUSTOMERID || (isStaffOrAdmin ? data.PCUSTOMERID : null);
  if (!customerId) {
    throw new ForbiddenError("A linked customer profile is required to place a booking");
  }

  // Validate BOOKUNTIL in batch
  if (data.PITEMSJSON && data.PITEMSJSON.length > 0) {
    const dayMenuIds = data.PITEMSJSON.map((item) => item.DAYMENUID).filter(Boolean);
    const menuDetails = await daymenuService.getDayMenusByIds(dayMenuIds);
    for (const menuDetail of menuDetails) {
      if (isPastCutoff(menuDetail.BOOKUNTIL)) {
        throw new BadRequestError(`Booking window has closed for item: ${menuDetail.ITEMNAME}`);
      }
    }
  }

  return await bookingRepository.createBooking({
    ...data,
    PCUSTOMERID: customerId,
    PBOOKEDBY: user.USERID,
  });
};

/**
 * Adds a single item to an existing active booking.
 *
 * @param {number|string} bookingId - Target booking ID
 * @param {object} itemData - Validated item payload containing `DAYMENUID` and `QTY`
 * @param {object} user - Authenticated user
 * @returns {Promise<object>} Added item summary and refreshed booking totals
 */
export const addBookingItem = async (bookingId, itemData, user) => {
  return await addBookingItemIncremental({
    bookingId: Number(bookingId),
    dayMenuId: Number(itemData.DAYMENUID),
    qty: Number(itemData.QTY),
    userId: user.USERID,
    customerId: user.CUSTOMERID,
    ctypeCode: user.CTYPECODE,
    user,
  });
};

/**
 * Updates the quantity of an existing booking item.
 *
 * @param {number|string} bookingId - Target booking ID
 * @param {number|string} itemId - Target booking item ID
 * @param {object} data - Validated payload containing `QTY` or `PQTY`
 * @param {object} user - Authenticated user
 * @returns {Promise<object>} Updated item details and refreshed booking totals
 */
export const updateBookingItemQty = async (bookingId, itemId, data, user) => {
  const qty = data.QTY !== undefined ? data.QTY : data.PQTY;
  return await updateBookingItemQtyIncremental({
    bookingId: Number(bookingId),
    itemId: Number(itemId),
    qty: Number(qty),
    userId: user.USERID,
    customerId: user.CUSTOMERID,
    ctypeCode: user.CTYPECODE,
    user,
  });
};

/**
 * Atomically replaces all items on an active booking, or cancels the booking if the item list is empty.
 *
 * @param {number|string} bookingId - Target booking ID
 * @param {Array<object>} items - Replacement item list (`DAYMENUID`/`dayMenuId` and `QTY`/`qty`)
 * @param {object} user - Authenticated user
 * @returns {Promise<{HEADER: object|null, ITEMS: Array<object>}>} Refreshed booking header and items
 */
export const updateBookingItemsBatch = async (bookingId, items, user) => {
  const bookingInfo = await bookingRepository.getBooking(bookingId);
  if (!bookingInfo || !bookingInfo.HEADER) {
    throw new NotFoundError("Booking not found");
  }

  assertCanAccessBooking(bookingInfo, user, "modify");

  if (bookingInfo.HEADER.STATUSCODE !== "CRT") {
    throw new BadRequestError("Only active bookings can be edited");
  }

  // If user removes all items, cancel the booking entirely and refund full balance
  if (!items || items.length === 0) {
    await cancelBooking(
      bookingId,
      { PCANCELREASON: "All items removed by user in edit meal planner" },
      user
    );
    return await bookingRepository.getBooking(bookingId);
  }

  const formattedItems = items.map((i) => ({
    DAYMENUID: Number(i.dayMenuId || i.DAYMENUID),
    QTY: Number(i.qty || i.QTY),
  }));

  await bookingRepository.updateBookingItem({
    PBOOKINGID: Number(bookingId),
    PITEMSJSON: formattedItems,
    PCHANGEDBY: user.USERID,
  });

  return await bookingRepository.getBooking(bookingId);
};

/**
 * Cancels an individual item on an active booking.
 *
 * @param {number|string} bookingId - Target booking ID
 * @param {number|string} itemId - Target booking item ID
 * @param {object} data - Cancellation payload (optional `PCANCELREASON`)
 * @param {object} user - Authenticated user
 * @returns {Promise<object>} Cancellation status and refreshed booking totals
 */
export const cancelBookingItem = async (bookingId, itemId, data, user) => {
  return await cancelBookingItemIncremental({
    bookingId: Number(bookingId),
    itemId: Number(itemId),
    cancelReason: data?.PCANCELREASON || null,
    userId: user.USERID,
    customerId: user.CUSTOMERID,
    ctypeCode: user.CTYPECODE,
    user,
  });
};

/**
 * Verifies ownership/access and cancellation cutoffs, then cancels an entire booking.
 *
 * @param {number|string} bookingId - Target booking ID
 * @param {object} data - Cancellation payload (`PCANCELREASON`, `PISSTAFFOVERRIDE`, etc.)
 * @param {object} user - Authenticated user
 * @returns {Promise<Array<Array<object>>>} Raw result sets returned by `CMSCANCELBOOK`
 */
export const cancelBooking = async (bookingId, data, user) => {
  const bookingInfo = await bookingRepository.getBooking(bookingId);
  if (!bookingInfo || !bookingInfo.HEADER) {
    throw new NotFoundError("Booking not found");
  }

  assertCanAccessBooking(bookingInfo, user, "cancel");

  const canteenId = bookingInfo.HEADER.CANTEENID ? Number(bookingInfo.HEADER.CANTEENID) : null;
  const isAuthorizedStaff = canteenId ? canAccessCanteen(user, canteenId, STAFF_ROLES) : isSysAdmin(user);
  const isStaffOverride = Boolean(data?.PISSTAFFOVERRIDE) && isAuthorizedStaff;

  if (!isStaffOverride) {
    // Check if past cancel cutoff
    const activeItems = (bookingInfo.ITEMS || []).filter(
      (item) => item.STATUSCODE === "CRT" || item.STATUSID === 30
    );

    for (const item of activeItems) {
      const menuDetail = await daymenuService.getDayMenuById(item.DAYMENUID);
      const cutoff = menuDetail?.CANCELUNTIL || menuDetail?.BOOKUNTIL;
      if (menuDetail && isPastCutoff(cutoff)) {
        throw new BadRequestError(`Cancellation window has closed for item: ${menuDetail.ITEMNAME}`);
      }
    }
  }

  return await bookingRepository.cancelBooking({
    PBOOKINGID: Number(bookingId),
    ...data,
    PISSTAFFOVERRIDE: isStaffOverride ? 1 : 0,
    PCANCELLEDBY: user.USERID,
  });
};

/**
 * Validates that an operation cannot be performed on a future-dated booking and checks canteen access.
 */
const assertNotFutureBooking = async (bookingId, actionDescription, user = null) => {
  const booking = await bookingRepository.getBooking(bookingId);
  if (user && booking?.HEADER?.CANTEENID && !canAccessCanteen(user, booking.HEADER.CANTEENID, STAFF_ROLES)) {
    throw new ForbiddenError("You are not assigned to this booking's canteen");
  }
  const servDate = booking?.HEADER?.SERVICEDATE;
  if (!servDate) return;

  const servDateStr = toMySQLDate(servDate);
  const todayStr = getTodayIST();

  if (servDateStr && servDateStr > todayStr) {
    throw new BadRequestError(
      `Cannot ${actionDescription} a future booking before its scheduled date (Scheduled: ${servDateStr}, Today: ${todayStr})`
    );
  }
};

/**
 * Serves an entire booking after confirming its service date is not in the future.
 *
 * @param {number|string} bookingId - Booking ID
 * @param {object} data - Serve payload
 * @param {number} userId - Staff user ID serving the booking
 * @param {number|null} [kioskId=null] - Optional kiosk ID
 * @param {object|null} [user=null] - Authenticated staff user context
 * @returns {Promise<Array<Array<object>>>} Raw result sets returned by `CMSSERVEBOOK`
 */
export const serveBooking = async (bookingId, data, userId, kioskId = null, user = null) => {
  await assertNotFutureBooking(bookingId, "serve", user);
  return await bookingRepository.serveBooking({
    PBOOKINGID: Number(bookingId),
    ...data,
    PSERVEDBY: userId,
    PKIOSKID: kioskId,
  });
};

/**
 * Marks a booking as no-show after confirming its service date is not in the future.
 *
 * @param {number|string} bookingId - Booking ID
 * @param {object} data - No-show payload (`PCHGREASON`, etc.)
 * @param {number} userId - Staff user ID marking no-show
 * @param {object|null} [user=null] - Authenticated staff user context
 * @returns {Promise<Array<Array<object>>>} Raw result sets returned by `CMSNOSHOWSINGLEBOOK`
 */
export const noShowBooking = async (bookingId, data, userId, user = null) => {
  await assertNotFutureBooking(bookingId, "mark as no-show", user);
  return await bookingRepository.noShowBooking({
    PBOOKINGID: Number(bookingId),
    ...data,
    PCHANGEDBY: userId,
  });
};

/**
 * Runs the end-of-day no-show sweep for uncollected `CRT` bookings on or before `cutoffDate` (IST).
 * Defaults to yesterday in IST when `cutoffDate` is omitted so offline kiosks can sync late serves first.
 *
 * @param {object} [params={}] - Sweep options
 * @param {string|Date|null} [params.cutoffDate] - Cutoff service date (`YYYY-MM-DD`, defaults to yesterday IST)
 * @param {number|null} [params.serviceId=null] - Optional service ID filter
 * @param {number} [params.changedBy] - System/admin user ID performing the sweep
 * @returns {Promise<{ CUTOFF_DATE: string, PROCESSED_COUNT: number }>} Sweep summary
 */
export const runEndOfDayNoShowSweep = async ({
  cutoffDate = null,
  serviceId = null,
  changedBy = env.NOSHOW_SWEEP_USER_ID,
} = {}) => {
  const resolvedCutoff = cutoffDate ? toMySQLDate(cutoffDate) : getYesterdayIST();
  const todayIst = getTodayIST();
  if (!resolvedCutoff || resolvedCutoff > todayIst) {
    throw new BadRequestError("Batch no-show sweep cannot run for a future date");
  }
  const result = await bookingRepository.runNoShowBatch({
    PSERVICEDATE: resolvedCutoff,
    PSERVICEID: serviceId ? Number(serviceId) : null,
    PCHANGEDBY: Number(changedBy) || 1,
  });
  return {
    CUTOFF_DATE: resolvedCutoff,
    PROCESSED_COUNT: result.PROCESSED_COUNT,
  };
};

/**
 * Toggles kiosk availability for a day menu item.
 *
 * @param {number|string} dayMenuId - Day menu item ID
 * @param {object} data - Toggle payload (`PISKIOSK`)
 * @param {object|number} userOrId - Authenticated staff user or user ID performing the toggle
 * @returns {Promise<Array<Array<object>>>} Raw result sets returned by `CMSTOGGLEKIOSK`
 */
export const toggleKiosk = async (dayMenuId, data, userOrId) => {
  const user = typeof userOrId === "object" && userOrId !== null ? userOrId : null;
  const userId = user ? user.USERID : userOrId;
  if (user) {
    const canteenId = await getResourceCanteenId("DAYMENU", dayMenuId);
    if (canteenId && !canAccessCanteen(user, canteenId, ROLES.CNTMGR, ROLES.CNTSTF)) {
      throw new ForbiddenError("You are not assigned to this canteen");
    }
  }
  return await bookingRepository.toggleKiosk({
    PDAYMENUID: Number(dayMenuId),
    ...data,
    PCHANGEDBY: userId,
  });
};

/**
 * Scans an RFID hash to retrieve today's active bookings for the matched customer.
 *
 * @param {string} rfidHash - Scanned RFID hash or UID
 * @param {number|null} [serviceId] - Optional meal service ID filter
 * @returns {Promise<Array<object>>} Today's active bookings for the customer
 */
export const scanRfid = async (rfidHash, serviceId) => {
  const bookings = await getBookingsByRfid(rfidHash, serviceId);

  if (!bookings || bookings.length === 0) {
    throw new NotFoundError("No active bookings found for this RFID");
  }

  return bookings;
};

/**
 * Serves an individual booking item after confirming the booking is not future-dated.
 *
 * @param {number|string} bookingId - Booking ID
 * @param {number|string} itemId - Booking item ID
 * @param {object} data - Serve payload (`PKIOSKID`, `PSERVEREASON`, `CHGREASON`)
 * @param {number} userId - Staff user ID serving the item
 * @returns {Promise<object|null>} Updated booking item row
 */
export const serveBookingItem = async (bookingId, itemId, data, userId, user = null) => {
  await assertNotFutureBooking(bookingId, "serve an item from", user);
  return await bookingRepository.serveBookingItem({
    PBOOKINGID: Number(bookingId),
    PBOOKITEMID: Number(itemId),
    PSERVEDBY: userId,
    PKIOSKID: data?.PKIOSKID || null,
    PCHGREASON: data?.PSERVEREASON || data?.CHGREASON || "Served at counter",
  });
};

/**
 * Resolves an active booking in the main CMS serving terminal by booking number,
 * employee/login code, customer ID, or visitor mobile number. RFID resolution is kiosk-only.
 *
 * @param {string} identifier - Booking number, employee/login code, customer ID, or 10-digit mobile number
 * @param {number|null} [canteenId=null] - Optional canteen ID scope
 * @param {number|null} [serviceId=null] - Optional service ID scope
 * @param {number|null} [kioskId=null] - Optional kiosk ID
 * @param {number|null} [daySlotId=null] - Optional day slot ID
 * @param {object|null} [user=null] - Authenticated staff user context
 * @returns {Promise<{HEADER: object, ITEMS: Array<object>}>} Resolved booking header and items
 */
export const resolveBooking = async (identifier, canteenId = null, serviceId = null, kioskId = null, daySlotId = null, user = null) => {
  if (user && canteenId && !canAccessCanteen(user, canteenId, STAFF_ROLES)) {
    throw new ForbiddenError("You are not assigned to this canteen for counter operations");
  }
  let targetIdentifier = (identifier || "").trim();

  // Visitor mobile lookup resolves to CUSTOMERID; RFID access keys are not accepted by this CMS path.
  const isPhoneNumber = /^[6-9]\d{9}$/.test(targetIdentifier);
  if (isPhoneNumber) {
    const matchedCustomer = await bookingRepository.findCustomerByPhone(targetIdentifier);
    if (matchedCustomer?.CUSTOMERID) {
      targetIdentifier = String(matchedCustomer.CUSTOMERID);
    }
  }

  let booking = null;
  try {
    booking = await bookingRepository.resolveBookingByIdentifier(
      targetIdentifier,
      canteenId,
      serviceId,
      kioskId,
      daySlotId
    );
  } catch (err) {
    // If original resolution failed with an employee error, give a friendly message
    throw new NotFoundError(`No active booking found today for identifier: ${identifier}`);
  }

  if (!booking || !booking.HEADER) {
    throw new NotFoundError("No active booking found for this identifier");
  }

  if (user && booking.HEADER.CANTEENID && !canAccessCanteen(user, booking.HEADER.CANTEENID, STAFF_ROLES)) {
    throw new ForbiddenError("You are not assigned to this booking's canteen");
  }

  return booking;
};



/**
 * Creates a batch of pre-bookings for a multi-day / 5-day weekly pass.
 *
 * @param {object} data - Weekly booking batch payload
 * @param {object} user - Authenticated user placing the bookings
 * @returns {Promise<Array<object>>} Created booking rows
 */
export const createWeeklyBookingBatch = async (data, user) => {
  const isStaffOrAdmin = isSysAdmin(user) || hasAnyCanteenRole(user, STAFF_ROLES);
  const customerId = user?.CUSTOMERID || (isStaffOrAdmin ? data.PCUSTOMERID : null);
  if (!customerId) {
    throw new ForbiddenError("Customer profile not found");
  }

  const createdBookings = await bookingRepository.createWeeklyBookingBatch({
    PBOOKTYPECODE: data.PBOOKTYPECODE || "PB",
    PCUSTOMERID: customerId,
    PBOOKINGSJSON: data.PBOOKINGSJSON,
    PBOOKEDBY: user.USERID,
    PREMARKS: data.PREMARKS || "5-Day Weekly Pass",
  });

  return createdBookings;
};

/**
 * Builds a structured weekly published menu map annotated with holidays, base items, and user bookings.
 *
 * @param {object} params - Weekly menu query parameters
 * @param {number|string} params.canteenId - Canteen ID
 * @param {string} params.startDate - Range start date (`YYYY-MM-DD`)
 * @param {string} params.endDate - Range end date (`YYYY-MM-DD`)
 * @param {object|null} [user=null] - Authenticated user object (used for customer type pricing and existing bookings)
 * @returns {Promise<object>} Structured weekly menu response (`daysMap`, `holidays`, `existingBookings`, `services`)
 */
export const getWeeklyPublishedMenu = async ({ canteenId, startDate, endDate }, user = null) => {
  const ctypeCode = user?.CTYPECODE || "VIS";
  const { menuItems, holidays } = await getWeeklyPublishedMenuRaw({
    canteenId,
    startDate,
    endDate,
    ctypeCode,
  });

  let existingBookings = [];
  if (user?.CUSTOMERID) {
    existingBookings = await getExistingBookingsInRange({
      customerId: user.CUSTOMERID,
      startDate,
      endDate,
    });
  }

  // Helper to get pure 'YYYY-MM-DD' string without timezone shift
  const normalizeDateStr = (val) => {
    if (!val) return "";
    if (typeof val === "string") return val.slice(0, 10);
    if (val instanceof Date) {
      const y = val.getFullYear();
      const m = String(val.getMonth() + 1).padStart(2, "0");
      const d = String(val.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
    return String(val).slice(0, 10);
  };

  // Create an existing bookings map: "YYYY-MM-DD_SERVICEID" -> booking
  const existingBookingsMap = {};
  for (const eb of existingBookings) {
    const dateStr = normalizeDateStr(eb.SERVICEDATE);
    const key = `${dateStr}_${eb.SERVICEID}`;
    existingBookingsMap[key] = eb;
  }

  // Holiday dates set for O(1) lookup
  const holidayMap = {};
  for (const h of holidays) {
    const hDateStr = normalizeDateStr(h.HOLIDAYDATE);
    holidayMap[hDateStr] = h.HOLIDAYNAME;
  }

  // Group items by date and then by service
  const daysMap = {};

  // First, populate closed holidays so even days with no menu rows are represented
  for (const h of holidays) {
    const hDateStr = normalizeDateStr(h.HOLIDAYDATE);
    if (!daysMap[hDateStr]) {
      daysMap[hDateStr] = {
        date: hDateStr,
        isHoliday: true,
        isSpecialHolidayService: false,
        holidayName: h.HOLIDAYNAME,
        services: {},
      };
    }
  }

  for (const item of menuItems) {
    const dateStr = normalizeDateStr(item.SERVDATE);
    const hasHoliday = Boolean(holidayMap[dateStr]);

    if (!daysMap[dateStr]) {
      daysMap[dateStr] = {
        date: dateStr,
        isHoliday: false,
        isSpecialHolidayService: hasHoliday,
        holidayName: holidayMap[dateStr] || null,
        services: {},
      };
    } else if (hasHoliday) {
      // Published menu exists on this holiday -> Manager enabled service!
      daysMap[dateStr].isHoliday = false;
      daysMap[dateStr].isSpecialHolidayService = true;
    }

    const sId = item.SERVICEID;
    if (!daysMap[dateStr].services[sId]) {
      const existingKey = `${dateStr}_${sId}`;
      daysMap[dateStr].services[sId] = {
        serviceId: sId,
        servCode: item.SERVCODE,
        servName: item.SERVNAME,
        startTime: item.STARTTIME,
        endTime: item.ENDTIME,
        existingBooking: existingBookingsMap[existingKey] || null,
        baseItem: null,
        items: [],
      };
    }

    daysMap[dateStr].services[sId].items.push(item);
    if (item.ISBASE === 1 && !daysMap[dateStr].services[sId].baseItem) {
      daysMap[dateStr].services[sId].baseItem = item;
    }
  }

  // Extract distinct services present in the weekly menu
  const serviceMap = new Map();
  for (const item of menuItems) {
    if (!serviceMap.has(item.SERVICEID)) {
      serviceMap.set(item.SERVICEID, {
        SERVICEID: item.SERVICEID,
        SERVCODE: item.SERVCODE,
        SERVNAME: item.SERVNAME,
        STARTTIME: item.STARTTIME,
        ENDTIME: item.ENDTIME,
      });
    }
  }
  const services = Array.from(serviceMap.values());

  return {
    canteenId,
    startDate,
    endDate,
    holidays,
    daysMap,
    existingBookings,
    services,
  };
};

/**
 * Generates printable booking report metadata and item rows for an authorized canteen staff/manager user.
 *
 * @param {object} query - Report query parameters (`canteenId`, `serviceId`, `fromDate`/`date`, `toDate`, `statusCodes`)
 * @param {object} user - Authenticated staff or manager user
 * @returns {Promise<{META: object, ROWS: Array<object>}>} Formatted report metadata and booking item rows
 */
export const getBookingPrintReport = async (query, user) => {
  const canteenId = Number(query.canteenId);
  if (!canAccessCanteen(user, canteenId, ["CNTMGR", "CNTAST", "CNTSTF"])) {
    throw new ForbiddenError("You do not have access to print reports for this canteen.");
  }

  const today = getTodayIST();
  const effectiveFrom = query.fromDate || query.date || today;
  const effectiveTo = query.toDate || effectiveFrom;
  if (effectiveTo < effectiveFrom) {
    throw new BadRequestError("toDate cannot be earlier than fromDate.");
  }

  const statusCodes = query.statusCodes || "CRT";
  const { meta, rows } = await bookingRepository.getBookingPrintReport({
    canteenId,
    serviceId: query.serviceId ? Number(query.serviceId) : null,
    fromDate: effectiveFrom,
    toDate: effectiveTo,
    statusCodes,
  });

  if (!meta) {
    throw new NotFoundError("Canteen facility not found");
  }

  return {
    META: {
      CANTEENID: meta.CANTEENID,
      CANTEENNAME: meta.CANTEENNAME,
      LOCATION: meta.LOCATION || meta.CANTEENNAME,
      SERVICEID: meta.SERVICEID ? Number(meta.SERVICEID) : null,
      SERVNAME: meta.SERVNAME || "All Services",
      FROMDATE: effectiveFrom,
      TODATE: effectiveTo,
      STATUSCODES: statusCodes,
      GENERATEDAT: new Date().toISOString(),
      GENERATEDBY: user.FULLNAME || user.LOGINID || "System User",
      TOTALBOOKINGS: Number(meta.TOTALBOOKINGS || 0),
      TOTALQUANTITY: Number(meta.TOTALQUANTITY || 0),
    },
    ROWS: rows.map((r) => ({
      BOOKID: r.BOOKID,
      BOOKNO: r.BOOKNO,
      CUSTOMERID: r.CUSTOMERID ?? null,
      STATUSCODE: r.STATUSCODE,
      EMPLOYEECODE: r.EMPLOYEECODE || "-",
      EMPLOYEENAME: r.EMPLOYEENAME,
      BOOKINGDATE: typeof r.BOOKINGDATE === "string" ? r.BOOKINGDATE.slice(0, 10) : r.BOOKINGDATE,
      SHORTNAME: r.SHORTNAME || r.ITEMNAME,
      ITEMNAME: r.ITEMNAME,
      QUANTITY: Number(r.QUANTITY || 0),
    })),
  };
};

const resolveAccessibleCanteenId = (canteenId, user) => {
  const resolved = canteenId ? Number(canteenId) : getDefaultCanteenId(user, STAFF_ROLES);
  if (!resolved || !Number.isInteger(resolved) || resolved <= 0) {
    throw new BadRequestError("A valid canteenId is required");
  }
  if (!canAccessCanteen(user, resolved, STAFF_ROLES)) {
    throw new ForbiddenError("You are not assigned to this canteen for counter operations");
  }
  return resolved;
};

/**
 * Fetches today's meal slots for an accessible canteen counter.
 *
 * @param {number|string|null} canteenId - Explicit canteen ID or `null` to use user's default staff canteen
 * @param {object} user - Authenticated canteen staff user
 * @returns {Promise<Array<object>>} Today's meal slot rows
 */
export const getTodaySlots = async (canteenId, user) => {
  const resolvedCanteenId = resolveAccessibleCanteenId(canteenId, user);
  return await bookingRepository.getTodaySlots(resolvedCanteenId);
};

/**
 * Fetches the currently active meal slot for an accessible canteen counter.
 *
 * @param {number|string|null} canteenId - Explicit canteen ID or `null` to use user's default staff canteen
 * @param {object} user - Authenticated canteen staff user
 * @returns {Promise<object|null>} Current active meal slot or `null`
 */
export const getCurrentSlot = async (canteenId, user) => {
  const resolvedCanteenId = resolveAccessibleCanteenId(canteenId, user);
  return await bookingRepository.getCurrentSlot(resolvedCanteenId);
};
