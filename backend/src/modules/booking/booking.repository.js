import { callSP, withConnection } from "../../db/connection.js";

/**
 * Fetches a single booking header and line items via `CMSGETBOOK` and `CMSGETBOOKITEMS`.
 *
 * @param {number|string} bookingId - Booking ID
 * @returns {Promise<{HEADER: object|null, ITEMS: Array<object>}>} Booking header and item list
 */
export const getBooking = async (bookingId) =>
  withConnection(async (conn) => {
    const { firstRow: header } = await conn.callSP("CMSGETBOOK", [bookingId]);
    if (!header) {
      return { HEADER: null, ITEMS: [] };
    }
    const { firstSet: items } = await conn.callSP("CMSGETBOOKITEMS", [bookingId]);
    return {
      HEADER: header,
      ITEMS: items || [],
    };
  });

/**
 * Fetches kitchen preparation item totals for a day slot via `CMSLISTKITCHENPREP`.
 *
 * @param {number|string} daySlotId - Day slot ID
 * @returns {Promise<Array<object>>} Kitchen prep summary rows
 */
export const getKitchenPrep = async (daySlotId) => {
  const { firstSet } = await callSP("CMSLISTKITCHENPREP", [daySlotId]);
  return firstSet;
};

/**
 * Lists bookings matching optional filter criteria via `CMSLISTBOOK`.
 *
 * @param {object} filters - Query filters
 * @param {number|null} [filters.PCUSTOMERID=null] - Customer ID filter
 * @param {number|null} [filters.PSERVICEID=null] - Meal service ID filter
 * @param {string|null} [filters.PSTARTDATE=null] - Start date filter (`YYYY-MM-DD`)
 * @param {string|null} [filters.PENDDATE=null] - End date filter (`YYYY-MM-DD`)
 * @param {string|null} [filters.PSTATUS=null] - Booking status code filter
 * @param {number|null} [filters.PCANTEENID=null] - Canteen ID filter
 * @returns {Promise<Array<object>>} Matching booking rows
 */
export const listBookings = async ({
  PCUSTOMERID = null,
  PSERVICEID = null,
  PSTARTDATE = null,
  PENDDATE = null,
  PSTATUS = null,
  PCANTEENID = null,
}) => {
  const { firstSet } = await callSP("CMSLISTBOOK", [
    PCUSTOMERID,
    PSERVICEID,
    PSTARTDATE,
    PENDDATE,
    PSTATUS,
    PCANTEENID,
  ]);
  return firstSet;
};

/**
 * Lists paginated booking history for a customer via `CMSLISTBOOKHISTORY`.
 *
 * @param {object} params - Pagination and filter parameters
 * @param {number} params.customerId - Customer ID
 * @param {string|null} [params.startDate=null] - Start date filter (`YYYY-MM-DD`)
 * @param {string|null} [params.endDate=null] - End date filter (`YYYY-MM-DD`)
 * @param {string|null} [params.statusCode=null] - Status code filter
 * @param {number} [params.page=1] - 1-based page number
 * @param {number} [params.pageSize=10] - Rows per page
 * @returns {Promise<Array<object>>} Paginated booking history rows with pagination metadata columns
 */
export const listBookingHistory = async ({
  customerId,
  startDate = null,
  endDate = null,
  statusCode = null,
  page = 1,
  pageSize = 10,
}) => {
  const { firstSet } = await callSP("CMSLISTBOOKHISTORY", [
    customerId,
    startDate,
    endDate,
    statusCode,
    Number(page) || 1,
    Number(pageSize) || 10,
  ]);
  return firstSet;
};

/**
 * Creates a new booking with line items and wallet settlement via `CMSADDBOOK`.
 *
 * @param {object} params - Booking creation payload
 * @param {string} params.PBOOKTYPECODE - Booking type code (e.g., `PB`, `WI`)
 * @param {number} params.PCUSTOMERID - Customer ID
 * @param {number} params.PSERVICEID - Service ID
 * @param {string} params.PSERVICEDATE - Service date (`YYYY-MM-DD`)
 * @param {Array<object>} params.PITEMSJSON - Array of ordered item objects
 * @param {number} params.PBOOKEDBY - User ID placing the booking
 * @param {string|null} [params.PREMARKS] - Optional booking remarks
 * @returns {Promise<object|null>} Created booking summary row
 */
export const createBooking = async ({
  PBOOKTYPECODE,
  PCUSTOMERID,
  PSERVICEID,
  PSERVICEDATE,
  PITEMSJSON,
  PBOOKEDBY,
  PREMARKS,
}) => {
  const { firstRow } = await callSP("CMSADDBOOK", [
    PBOOKTYPECODE,
    PCUSTOMERID,
    PSERVICEID,
    PSERVICEDATE,
    JSON.stringify(PITEMSJSON),
    PBOOKEDBY,
    PREMARKS || null,
  ]);
  return firstRow;
};

/**
 * Creates a batch of pre-bookings for a weekly pass via `CMSADDBOOKWEEKLY`.
 *
 * @param {object} params - Weekly batch payload
 * @param {string} [params.PBOOKTYPECODE="PB"] - Booking type code
 * @param {number} params.PCUSTOMERID - Customer ID
 * @param {Array<object>} params.PBOOKINGSJSON - Per-day booking definitions
 * @param {number} params.PBOOKEDBY - User ID placing the bookings
 * @param {string} [params.PREMARKS="5-Day Weekly Pass"] - Optional remarks
 * @returns {Promise<Array<object>>} Created booking rows
 */
export const createWeeklyBookingBatch = async ({
  PBOOKTYPECODE = "PB",
  PCUSTOMERID,
  PBOOKINGSJSON,
  PBOOKEDBY,
  PREMARKS = "5-Day Weekly Pass",
}) => {
  const { firstSet } = await callSP("CMSADDBOOKWEEKLY", [
    PBOOKTYPECODE,
    PCUSTOMERID,
    JSON.stringify(PBOOKINGSJSON),
    PBOOKEDBY,
    PREMARKS || null,
  ]);
  return firstSet;
};

/**
 * Atomically replaces items on an existing booking via `CMSUPDBOOKITEM`.
 *
 * @param {object} params - Item replacement payload
 * @param {number} params.PBOOKINGID - Booking ID
 * @param {string|Array<object>} params.PITEMSJSON - Updated items list or JSON string
 * @param {number} params.PCHANGEDBY - User ID performing the update
 * @returns {Promise<Array<Array<object>>>} Raw result sets returned by `CMSUPDBOOKITEM`
 */
export const updateBookingItem = async ({
  PBOOKINGID,
  PITEMSJSON,
  PCHANGEDBY,
}) => {
  const { allSets } = await callSP("CMSUPDBOOKITEM", [
    PBOOKINGID,
    typeof PITEMSJSON === "string" ? PITEMSJSON : JSON.stringify(PITEMSJSON || []),
    PCHANGEDBY,
  ]);
  return allSets;
};

/**
 * Marks a single booking item as served via `CMSSERVEBOOKITEM`.
 *
 * @param {object} params - Item serving payload
 * @param {number} params.PBOOKINGID - Booking ID
 * @param {number} params.PBOOKITEMID - Booking item ID
 * @param {number} params.PSERVEDBY - Staff user ID serving the item
 * @param {number|null} [params.PKIOSKID=null] - Kiosk ID if served via kiosk
 * @param {string} [params.PCHGREASON="Served at counter"] - Audit reason
 * @returns {Promise<object|null>} Updated booking item row
 */
export const serveBookingItem = async ({
  PBOOKINGID,
  PBOOKITEMID,
  PSERVEDBY,
  PKIOSKID = null,
  PCHGREASON = "Served at counter",
}) => {
  const { firstRow } = await callSP("CMSSERVEBOOKITEM", [
    PBOOKINGID,
    PBOOKITEMID,
    PSERVEDBY,
    PKIOSKID,
    PCHGREASON,
  ]);
  return firstRow;
};

/**
 * Cancels an entire booking and processes wallet refund via `CMSCANCELBOOK`.
 *
 * @param {object} params - Cancellation payload
 * @param {number} params.PBOOKINGID - Booking ID
 * @param {number} params.PCANCELLEDBY - User ID performing the cancellation
 * @param {number|boolean} [params.PISSTAFFOVERRIDE=0] - Whether staff override applies (`1` or `0`)
 * @param {string} [params.PCANCELREASON] - Cancellation reason
 * @param {string} [params.CANCELREASON] - Alternate cancellation reason field
 * @returns {Promise<Array<Array<object>>>} Raw result sets returned by `CMSCANCELBOOK`
 */
export const cancelBooking = async ({
  PBOOKINGID,
  PCANCELLEDBY,
  PISSTAFFOVERRIDE = 0,
  PCANCELREASON,
  CANCELREASON,
}) => {
  const reason = PCANCELREASON || CANCELREASON || "Cancelled by user";
  const override = PISSTAFFOVERRIDE ? 1 : 0;
  const { allSets } = await callSP("CMSCANCELBOOK", [
    PBOOKINGID,
    PCANCELLEDBY,
    override,
    reason,
  ]);
  return allSets;
};

/**
 * Marks an entire booking as served via `CMSSERVEBOOK`.
 *
 * @param {object} params - Serve payload
 * @param {number} params.PBOOKINGID - Booking ID
 * @param {number} params.PSERVEDBY - Staff user ID serving the booking
 * @param {number|null} [params.PKIOSKID=null] - Kiosk ID if served via kiosk
 * @returns {Promise<Array<Array<object>>>} Raw result sets returned by `CMSSERVEBOOK`
 */
export const serveBooking = async ({
  PBOOKINGID,
  PSERVEDBY,
  PKIOSKID = null,
}) => {
  const { allSets } = await callSP("CMSSERVEBOOK", [
    PBOOKINGID,
    PSERVEDBY,
    PKIOSKID,
  ]);
  return allSets;
};

/**
 * Marks a booking as no-show via `CMSNOSHOWSINGLEBOOK`.
 *
 * @param {object} params - No-show payload
 * @param {number} params.PBOOKINGID - Booking ID
 * @param {number} params.PCHANGEDBY - Staff user ID marking no-show
 * @param {string|null} [params.PCHGREASON] - Optional reason for status change
 * @returns {Promise<Array<Array<object>>>} Raw result sets returned by `CMSNOSHOWSINGLEBOOK`
 */
export const noShowBooking = async ({
  PBOOKINGID,
  PCHANGEDBY,
  PCHGREASON,
}) => {
  const { allSets } = await callSP("CMSNOSHOWSINGLEBOOK", [
    PBOOKINGID,
    PCHANGEDBY,
    PCHGREASON || null,
  ]);
  return allSets;
};

/**
 * Marks all expired uncollected (`CRT`) bookings on or before `PSERVICEDATE` as no-show via `CMSNOSHOWBOOK`.
 *
 * @param {object} params - Batch no-show parameters
 * @param {string} params.PSERVICEDATE - Cutoff service date (`YYYY-MM-DD` in IST)
 * @param {number|null} [params.PSERVICEID=null] - Optional service ID filter
 * @param {number} [params.PCHANGEDBY=1] - Staff/system user ID performing the sweep
 * @returns {Promise<{ PROCESSED_COUNT: number }>} Processed booking count summary
 */
export const runNoShowBatch = async ({
  PSERVICEDATE,
  PSERVICEID = null,
  PCHANGEDBY = 1,
}) => {
  const { firstRow } = await callSP("CMSNOSHOWBOOK", [
    PSERVICEDATE,
    PSERVICEID,
    PCHANGEDBY,
  ]);
  return {
    PROCESSED_COUNT: Number(firstRow?.PROCESSED_COUNT ?? 0),
  };
};

/**
 * Toggles kiosk availability for a day menu item via `CMSTOGGLEKIOSK`.
 *
 * @param {object} params - Toggle payload
 * @param {number} params.PDAYMENUID - Day menu item ID
 * @param {number|boolean} params.PISKIOSK - Kiosk enabled flag
 * @param {number} params.PCHANGEDBY - Staff user ID performing the toggle
 * @returns {Promise<Array<Array<object>>>} Raw result sets returned by `CMSTOGGLEKIOSK`
 */
export const toggleKiosk = async ({
  PDAYMENUID,
  PISKIOSK,
  PCHANGEDBY,
}) => {
  const { allSets } = await callSP("CMSTOGGLEKIOSK", [
    PDAYMENUID,
    PISKIOSK,
    PCHANGEDBY,
  ]);
  return allSets;
};

/**
 * Resolves an active booking at a serving counter/kiosk by identifier via `CMSKIOSKRESOLVEBOOKING`.
 *
 * @param {string} identifier - Booking number, customer ID, or employee/login code (RFID is kiosk-only)
 * @param {number|null} [canteenId=null] - Optional canteen ID scope
 * @param {number|null} [serviceId=null] - Unused legacy service ID parameter
 * @param {number|null} [kioskId=null] - Optional kiosk ID
 * @param {number|null} [daySlotId=null] - Optional day slot ID
 * @returns {Promise<{HEADER: object, ITEMS: Array<object>}|null>} `allSets[0][0]` is the resolved booking header and `allSets[1]` is its items, or `null` if not found
 */
export const resolveBookingByIdentifier = async (
  identifier,
  canteenId = null,
  serviceId = null,
  kioskId = null,
  daySlotId = null
) =>
  withConnection(async (conn) => {
    const trimmed = (identifier || "").trim();
    const { firstRow: header } = await conn.callSP("CMSKIOSKRESOLVEBOOKING", [
      trimmed,
      canteenId ? Number(canteenId) : null,
      kioskId ? Number(kioskId) : null,
      daySlotId ? Number(daySlotId) : null,
      0,
    ]);

    if (!header) {
      return null;
    }

    const { firstSet: items } = await conn.callSP("CMSKSKBOOKITEMS", [header.BOOKID]);
    return {
      HEADER: header,
      ITEMS: items || [],
    };
  });

/**
 * Finds an active confirmed pre-booking header and items in a meal slot context via `CMSGETACTIVEBOOKINGCTX` and `CMSGETCTXITEMS`.
 *
 * @param {object} params - Lookup context
 * @param {number} params.customerId - Customer ID
 * @param {number|null} [params.canteenId=null] - Optional canteen ID
 * @param {number} params.serviceId - Service ID
 * @param {string} params.serviceDate - Service date (`YYYY-MM-DD`)
 * @returns {Promise<{HEADER: object, ITEMS: Array<object>}|null>} Active booking header and items, or `null` if none exists
 */
export const getActiveBookingContext = async ({
  customerId,
  canteenId = null,
  serviceId,
  serviceDate,
}) =>
  withConnection(async (conn) => {
    const { firstRow: header } = await conn.callSP("CMSGETACTIVEBOOKINGCTX", [
      Number(customerId),
      canteenId ? Number(canteenId) : null,
      Number(serviceId),
      serviceDate,
    ]);

    if (!header) {
      return null;
    }

    const { firstSet: items } = await conn.callSP("CMSGETCTXITEMS", [header.BOOKID]);
    return {
      HEADER: header,
      ITEMS: items || [],
    };
  });

/**
 * Atomically adds an item to an active booking with price check, capacity check, and wallet settlement via `CMSADDBOOKINGITEM`.
 *
 * @param {object} params - Item addition payload
 * @param {number} params.bookingId - Booking ID
 * @param {number} params.dayMenuId - Day menu item ID
 * @param {number} params.qty - Quantity to add
 * @param {number} params.userId - Acting user ID
 * @param {string|null} [params.remarks=null] - Optional audit remarks
 * @returns {Promise<object|null>} First row returned by `CMSADDBOOKINGITEM`
 */
export const addBookingItemIncremental = async ({
  bookingId,
  dayMenuId,
  qty,
  userId,
  remarks = null,
}) => {
  const { firstRow } = await callSP("CMSADDBOOKINGITEM", [
    Number(bookingId),
    Number(dayMenuId),
    Number(qty),
    Number(userId),
    remarks || null,
  ]);
  return firstRow;
};

/**
 * Atomically updates quantity of an item in an active booking with capacity check and wallet delta via `CMSUPDBOOKINGITEMQTY`.
 *
 * @param {object} params - Quantity update payload
 * @param {number} params.itemId - Booking item ID
 * @param {number} params.qty - New item quantity
 * @param {number} params.userId - Acting user ID
 * @param {string|null} [params.remarks=null] - Optional audit remarks
 * @returns {Promise<object|null>} First row returned by `CMSUPDBOOKINGITEMQTY`
 */
export const updateBookingItemQtyIncremental = async ({
  itemId,
  qty,
  userId,
  remarks = null,
}) => {
  const { firstRow } = await callSP("CMSUPDBOOKINGITEMQTY", [
    Number(itemId),
    Number(qty),
    Number(userId),
    remarks || null,
  ]);
  return firstRow;
};

/**
 * Atomically cancels an item in an active booking with cutoff check and wallet refund via `CMSCANCELBOOKINGITEM`.
 *
 * @param {object} params - Item cancellation payload
 * @param {number} params.itemId - Booking item ID
 * @param {number} params.userId - Acting user ID
 * @param {string|null} [params.remarks=null] - Optional cancellation remarks
 * @returns {Promise<object|null>} First row containing `RESULT` and refund metadata
 */
export const cancelBookingItemIncremental = async ({
  itemId,
  userId,
  remarks = null,
}) => {
  const { firstRow } = await callSP("CMSCANCELBOOKINGITEM", [
    Number(itemId),
    Number(userId),
    remarks || null,
  ]);
  return firstRow;
};

/**
 * Fetches published menu items for a weekly date range with customer pricing via `CMSVIEWMENURANGE`.
 *
 * @param {object} params - Range lookup parameters
 * @param {number} params.canteenId - Canteen ID
 * @param {string} params.startDate - Range start date (`YYYY-MM-DD`)
 * @param {string} params.endDate - Range end date (`YYYY-MM-DD`)
 * @param {string} [params.ctypeCode="VIS"] - Customer type code for pricing
 * @returns {Promise<Array<object>>} Published menu item rows across the date range
 */
export const getWeeklyMenuRange = async ({
  canteenId,
  startDate,
  endDate,
  ctypeCode = "VIS",
}) => {
  const { firstSet } = await callSP("CMSVIEWMENURANGE", [
    Number(canteenId),
    startDate,
    endDate,
    ctypeCode || "VIS",
  ]);
  return firstSet;
};

/**
 * Fetches holidays within a date range (including recurring holidays) via `CMSLISTHOLIDAYSRANGE`.
 *
 * @param {string} startDate - Range start date (`YYYY-MM-DD`)
 * @param {string} endDate - Range end date (`YYYY-MM-DD`)
 * @returns {Promise<Array<object>>} Holiday records in range
 */
export const getHolidaysInRange = async (startDate, endDate) => {
  const { firstSet } = await callSP("CMSLISTHOLIDAYSRANGE", [startDate, endDate]);
  return firstSet;
};

/**
 * Fetches existing non-cancelled bookings for a customer in a date range via `CMSLISTBOOKINGSOFRANGE`.
 *
 * @param {object} params - Range lookup parameters
 * @param {number} params.customerId - Customer ID
 * @param {string} params.startDate - Range start date (`YYYY-MM-DD`)
 * @param {string} params.endDate - Range end date (`YYYY-MM-DD`)
 * @returns {Promise<Array<object>>} Existing booking summary rows
 */
export const getExistingBookingsInRange = async ({
  customerId,
  startDate,
  endDate,
}) => {
  const { firstSet } = await callSP("CMSLISTBOOKINGSOFRANGE", [
    Number(customerId),
    startDate,
    endDate,
  ]);
  return firstSet;
};

/**
 * Fetches active confirmed bookings for today for a customer (used by RFID scanning) via `CMSGETTODAYACTIVEBOOKINGS`.
 *
 * @param {number} customerId - Customer ID
 * @param {number|null} [serviceId=null] - Optional service ID filter
 * @returns {Promise<Array<object>>} Active bookings for today
 */
export const getTodayActiveBookings = async (customerId, serviceId = null) => {
  const { firstSet } = await callSP("CMSGETTODAYACTIVEBOOKINGS", [
    Number(customerId),
    serviceId ? Number(serviceId) : null,
  ]);
  return firstSet;
};

/**
 * Resolves a customer ID from a user or visitor 10-digit mobile phone number via `CMSFINDCUSTBYPHONE`.
 *
 * @param {string|number} phone - 10-digit mobile phone number
 * @returns {Promise<object|null>} Matched customer record or `null`
 */
export const findCustomerByPhone = async (phone) => {
  const { firstRow } = await callSP("CMSFINDCUSTBYPHONE", [String(phone).trim()]);
  return firstRow;
};

/**
 * Validates an RFID access key value via `CMSVALIDATEACCKEY`.
 *
 * @param {string} rfidHash - Scanned RFID hash or UID
 * @returns {Promise<object|null>} Resolved access key / customer identity row or `null`
 */
export const validateAccessKey = async (rfidHash) => {
  const { firstRow } = await callSP("CMSVALIDATEACCKEY", [String(rfidHash).trim()]);
  return firstRow;
};

/**
 * Fetches printable booking report summary and sorted item rows via `CMSPRINTBOOKINGREPORT`.
 *
 * @param {object} params - Report parameters
 * @param {number} params.canteenId - Canteen ID
 * @param {number|null} [params.serviceId=null] - Optional meal service ID filter
 * @param {string} params.fromDate - Start date (`YYYY-MM-DD`)
 * @param {string} params.toDate - End date (`YYYY-MM-DD`)
 * @param {string} [params.statusCodes="CRT"] - Comma-separated booking status codes
 * @returns {Promise<{meta: object|null, rows: Array<object>}>} `allSets[0][0]` is report metadata and `allSets[1]` is the sorted booking line-item rows
 */
export const getBookingPrintReport = async ({
  canteenId,
  serviceId = null,
  fromDate,
  toDate,
  statusCodes = "CRT",
}) =>
  withConnection(async (conn) => {
    const args = [
      Number(canteenId),
      serviceId ? Number(serviceId) : null,
      fromDate,
      toDate,
      statusCodes || "CRT",
    ];
    const { firstRow: meta } = await conn.callSP("CMSPRINTBOOKINGREPORT", args);
    if (!meta) {
      return { meta: null, rows: [] };
    }
    const { firstSet: rows } = await conn.callSP("CMSPRTBKROWS", args);
    return {
      meta,
      rows: rows || [],
    };
  });

/**
 * Fetches today's meal slots for a canteen via `CMSLISTTODAYMEALSLOTS`.
 *
 * @param {number|string} canteenId - Canteen ID
 * @returns {Promise<Array<object>>} Today's meal slot rows
 */
export const getTodaySlots = async (canteenId) => {
  const { firstSet } = await callSP("CMSLISTTODAYMEALSLOTS", [Number(canteenId)]);
  return firstSet;
};

/**
 * Fetches the currently active serving slot for a canteen via `CMSKIOSKGETCURRENTSLOT`.
 *
 * @param {number|string} canteenId - Canteen ID
 * @returns {Promise<object|null>} Current active meal slot or `null`
 */
export const getCurrentSlot = async (canteenId) => {
  const { firstRow } = await callSP("CMSKIOSKGETCURRENTSLOT", [
    Number(canteenId),
    null,
  ]);
  return firstRow;
};
