import { callSP, withConnection } from "../../db/connection.js";

/**
 * Resolves user and customer records by Login ID or RFID Access Key using stored procedures `CMSLOGININFO` and fallback `CMSFINDCUSTBYIDENTIFIER`.
 * @param {string} identifier - Login ID, employee/contract code, or RFID key.
 * @returns {Promise<{USER: Object|null, CUSTOMER: Object|null}>} Normalized user and customer payloads.
 */
export const getLoginInfo = async (identifier) => {
  const trimmed = (identifier || "").trim();
  if (!trimmed) {
    return { USER: null, CUSTOMER: null };
  }

  // 1. Try direct CMSLOGININFO by username/loginId
  const { firstRow: raw } = await callSP("CMSLOGININFO", [trimmed]);
  if (raw) {
    return {
      USER: {
        USERID: raw.USERID,
        LOGINID: raw.LOGINID,
        FULLNAME: raw.FULLNAME,
        EMAIL: raw.EMAIL,
        MOBILENO: raw.MOBILENO,
        AUTHPROV: raw.AUTHPROV,
        AUTHID: raw.AUTHID,
        ISACTIVE: raw.ISACTIVE,
      },
      CUSTOMER: raw.CUSTOMERID
        ? {
            CUSTOMERID: raw.CUSTOMERID,
            CTYPECODE: raw.CTYPECODE,
            DISPNAME: raw.DISPNAME,
            STATUSID: raw.CUSTOMERSTATUS,
            LOGINID: raw.LOGINID,
          }
        : null,
    };
  }

  // 2. Fallback to CMSFINDCUSTBYIDENTIFIER (matches RFID key, emp code, cont code, customerId)
  const { firstRow: custRaw } = await callSP("CMSFINDCUSTBYIDENTIFIER", [trimmed]);
  if (custRaw) {
    return {
      USER: custRaw.USERID
        ? {
            USERID: custRaw.USERID,
            LOGINID: custRaw.LOGINID,
            FULLNAME: custRaw.FULLNAME,
            EMAIL: custRaw.EMAIL,
            MOBILENO: custRaw.MOBILENO,
          }
        : null,
      CUSTOMER: {
        CUSTOMERID: custRaw.CUSTOMERID,
        CTYPECODE: custRaw.CTYPECODE,
        DISPNAME: custRaw.DISPNAME,
        STATUSID: custRaw.STATUSID,
        LOGINID: custRaw.LOGINID || null,
      },
    };
  }

  return {
    USER: null,
    CUSTOMER: null,
  };
};

/**
 * Lists bookings for a customer within optional date and canteen filters using stored procedure `CMSLISTBOOK`.
 * @param {number|string} customerId - Customer ID.
 * @param {number|string|null} [serviceId=null] - Optional meal service ID.
 * @param {string|null} [startDate=null] - Optional start date (`YYYY-MM-DD`).
 * @param {string|null} [endDate=null] - Optional end date (`YYYY-MM-DD`).
 * @param {number|string|null} [canteenId=null] - Optional canteen ID.
 * @returns {Promise<Array<Object>>} Booking rows from `firstSet`.
 */
export const listBookings = async (
  customerId,
  serviceId = null,
  startDate = null,
  endDate = null,
  canteenId = null
) => {
  const { firstSet } = await callSP("CMSLISTBOOK", [
    customerId,
    serviceId || null,
    startDate || null,
    endDate || null,
    null, // status
    canteenId || null,
  ]);
  return firstSet;
};

/**
 * Lists paginated booking history using stored procedure `CMSLISTBOOKHISTORY`.
 * @param {number|string} customerId - Customer ID.
 * @param {string|null} [startDate=null] - Optional start date (`YYYY-MM-DD`).
 * @param {string|null} [endDate=null] - Optional end date (`YYYY-MM-DD`).
 * @param {string|null} [statusCode=null] - Optional booking status code filter.
 * @param {number} [page=1] - 1-based page number.
 * @param {number} [pageSize=10] - Number of rows per page.
 * @returns {Promise<Array<Object>>} Paginated booking history rows (`firstSet`).
 */
export const listBookingsHistory = async (
  customerId,
  startDate = null,
  endDate = null,
  statusCode = null,
  page = 1,
  pageSize = 10
) => {
  const { firstSet } = await callSP("CMSLISTBOOKHISTORY", [
    customerId,
    startDate || null,
    endDate || null,
    statusCode || null,
    Number(page) || 1,
    Number(pageSize) || 10,
  ]);
  return firstSet;
};

/**
 * Retrieves the last N bookings for self-service kiosk with active upcoming bookings nearest to current date first using stored procedure `CMSKIOSKGETCUSTOMERBOOKINGS`.
 * @param {number|string} customerId - Customer ID.
 * @param {number} [limit=10] - Maximum number of bookings to return.
 * @returns {Promise<Array<Object>>} Customer booking rows (`firstSet`).
 */
export const getKioskCustomerBookings = async (customerId, limit = 10) => {
  const { firstSet } = await callSP("CMSKIOSKGETCUSTOMERBOOKINGS", [
    Number(customerId),
    Number(limit) || 10,
  ]);
  return firstSet;
};

/**
 * Retrieves wallet details for eligible customers using stored procedure `CMSGETWALLET`.
 * @param {number|string} customerId - Customer ID.
 * @returns {Promise<Object|null>} Wallet record (`firstRow`).
 */
export const getCustomerWallet = async (customerId) => {
  const { firstRow } = await callSP("CMSGETWALLET", [customerId]);
  return firstRow;
};

/**
 * Cancels a booking using stored procedure `CMSCANCELBOOK`.
 * @param {number|string} bookingId - Booking ID to cancel.
 * @param {number|string} userId - Acting user ID.
 * @param {string} [reason="Cancelled at Kiosk"] - Cancellation reason.
 * @returns {Promise<Array<Array<Object>>>} Raw `allSets` returned by `CMSCANCELBOOK`.
 */
export const cancelBooking = async (
  bookingId,
  userId,
  reason = "Cancelled at Kiosk",
  isStaffOverride = false
) => {
  const { allSets } = await callSP("CMSCANCELBOOK", [
    bookingId,
    userId,
    isStaffOverride ? 1 : 0,
    reason,
  ]);
  return allSets;
};

/**
 * Records a kiosk hardware heartbeat using stored procedure `CMSHEARTBEATKIOSK`.
 * @param {number|string} kioskId - Kiosk device ID.
 * @param {string} ipAddress - Client IP address.
 * @returns {Promise<Array<Array<Object>>>} Raw `allSets` returned by `CMSHEARTBEATKIOSK`.
 */
export const recordHeartbeat = async (kioskId, ipAddress) => {
  const { allSets } = await callSP("CMSHEARTBEATKIOSK", [kioskId, ipAddress]);
  return allSets;
};

/**
 * Retrieves the currently operating or next upcoming meal slot for a kiosk terminal using stored procedure `CMSKIOSKGETCURRENTSLOT`.
 * @param {number|string|null} [canteenId=null] - Optional canteen ID.
 * @param {number|string|null} [kioskId=null] - Optional kiosk device ID.
 * @returns {Promise<Object|null>} Current/next meal slot row (`firstRow`).
 */
export const getCurrentSlot = async (canteenId = null, kioskId = null) => {
  const { firstRow } = await callSP("CMSKIOSKGETCURRENTSLOT", [
    canteenId ? Number(canteenId) : null,
    kioskId ? Number(kioskId) : null,
  ]);
  return firstRow;
};

/**
 * Resolves an active booking for serving with time/meal-slot awareness using stored procedure `CMSKIOSKRESOLVEBOOKING`.
 * @param {string} identifier - Booking number, employee/contract code, or RFID key.
 * @param {number|string|null} [canteenId=null] - Optional canteen ID.
 * @param {number|string|null} [kioskId=null] - Optional kiosk device ID.
 * @param {number|string|null} [daySlotId=null] - Optional day slot ID.
 * @returns {Promise<{HEADER: Object, ITEMS: Array<Object>}|null>} Booking header (`CMSKIOSKRESOLVEBOOKING`) and items (`CMSKSKBOOKITEMS`), or `null` if not found.
 */
export const resolveKioskBooking = async (identifier, canteenId = null, kioskId = null, daySlotId = null) => {
  const trimmed = (identifier || "").trim();
  return withConnection(async (conn) => {
    const { firstRow: header } = await conn.callSP("CMSKIOSKRESOLVEBOOKING", [
      trimmed,
      canteenId ? Number(canteenId) : null,
      kioskId ? Number(kioskId) : null,
      daySlotId ? Number(daySlotId) : null,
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
};

/**
 * Marks a booking as served with audit and kiosk attribution using stored procedure `CMSSERVEBOOK`.
 * @param {number|string} bookingId - Booking ID.
 * @param {number|string} userId - Serving staff user ID.
 * @param {number|string|null} [kioskId=null] - Optional kiosk device ID.
 * @returns {Promise<Object|null>} Serve result row (`firstRow`).
 */
export const serveKioskBooking = async (bookingId, userId, kioskId = null) => {
  const { firstRow } = await callSP("CMSSERVEBOOK", [
    Number(bookingId),
    Number(userId),
    kioskId ? Number(kioskId) : null,
  ]);
  return firstRow;
};

/**
 * Executes a single round-trip self-service scan using stored procedure `CMSKIOSKSCANSELFSERVICE`.
 * @param {string} identifier - Employee code, login ID, or RFID key.
 * @param {number|string|null} [canteenId=null] - Optional canteen ID.
 * @param {number|string|null} [kioskId=null] - Optional kiosk device ID.
 * @returns {Promise<{customer: Object|null, todayBookings: Array<Object>, upcomingBookings: Array<Object>}>} Customer profile (`CMSKIOSKSCANSELFSERVICE`), today's bookings (`CMSKSKSCANBKTDY`), and upcoming bookings (`CMSKSKSCANBKUPC`).
 */
export const scanSelfServiceAtomic = async (identifier, canteenId = null, kioskId = null) => {
  return withConnection(async (conn) => {
    const { firstRow: customer } = await conn.callSP("CMSKIOSKSCANSELFSERVICE", [
      identifier ? String(identifier).trim() : "",
      canteenId ? Number(canteenId) : null,
      kioskId ? Number(kioskId) : null,
    ]);

    if (!customer) {
      return { customer: null, todayBookings: [], upcomingBookings: [] };
    }

    const { firstSet: todayBookings } = await conn.callSP("CMSKSKSCANBKTDY", [customer.CUSTOMERID]);
    const { firstSet: upcomingBookings } = await conn.callSP("CMSKSKSCANBKUPC", [customer.CUSTOMERID]);

    return {
      customer,
      todayBookings: todayBookings || [],
      upcomingBookings: upcomingBookings || [],
    };
  });
};

/** Validates an RFID access key and returns its active customer context via `CMSVALIDATEACCKEY`. */
export const validateSelfServiceRfid = async (rfidUid) => {
  const { firstRow } = await callSP("CMSVALIDATEACCKEY", [String(rfidUid || "").trim()]);
  return firstRow || null;
};

/**
 * Identifies a registered kiosk hardware device by client IP address using stored procedure `CMSIDENTIFYKIOSK`.
 * @param {string} ip - Normalized client IPv4 address.
 * @returns {Promise<Object|null>} Kiosk device record (`firstRow`).
 */
export const identifyKioskDevice = async (ip) => {
  const { firstRow } = await callSP("CMSIDENTIFYKIOSK", [ip]);
  return firstRow;
};

/**
 * Registers or updates a hardware kiosk terminal device using stored procedure `CMSREGISTERKIOSKDEVICE`.
 * @param {Object} params - Device registration payload.
 * @param {string} params.DEVICECODE - Unique device code.
 * @param {string} params.DEVICENAME - Human-readable device name.
 * @param {string} params.IPADDRESS - Static terminal IP address.
 * @param {string|null} [params.MACADDRESS=null] - Optional MAC address.
 * @param {number|string} params.CANTEENID - Assigned canteen ID.
 * @param {string} params.KIOSKTYPE - Terminal type (`STAFF_COUNTER` or `EMP_SELF_SERVICE`).
 * @param {number|string} params.USERID - Acting administrator user ID.
 * @returns {Promise<Object|null>} Registered/updated kiosk device row (`firstRow`).
 */
export const registerKioskDevice = async ({
  DEVICECODE,
  DEVICENAME,
  IPADDRESS,
  MACADDRESS = null,
  CANTEENID,
  KIOSKTYPE,
  USERID,
}) => {
  const { firstRow } = await callSP("CMSREGISTERKIOSKDEVICE", [
    DEVICECODE,
    DEVICENAME,
    IPADDRESS,
    MACADDRESS,
    CANTEENID,
    KIOSKTYPE,
    USERID,
  ]);
  return firstRow;
};

/**
 * Lists all registered kiosk devices, optionally filtered by canteen, using stored procedure `CMSLISTKIOSKDEVICES`.
 * @param {number|string|null} [CANTEENID=null] - Optional canteen ID filter.
 * @returns {Promise<Array<Object>>} Kiosk device rows with normalized numeric `STATUSID` (`firstSet`).
 */
export const listKioskDevices = async (CANTEENID = null) => {
  const { firstSet } = await callSP("CMSLISTKIOSKDEVICES", [CANTEENID]);
  return firstSet.map((row) => ({
    ...row,
    STATUSID:
      row.STATUSID != null
        ? Number(row.STATUSID)
        : row.ISACTIVE === 1 || row.STATUSCODE === "ACT"
        ? 10
        : 11,
  }));
};

/**
 * Retrieves available meal services for a given canteen and date using stored procedure `CMSKIOSKGETNEXTDAYSERVICES`.
 * @param {number|string} canteenId - Canteen ID.
 * @param {string} serviceDate - Target service date (`YYYY-MM-DD`).
 * @returns {Promise<Array<Object>>} Available meal service rows (`firstSet`).
 */
export const getNextDayServices = async (canteenId, serviceDate) => {
  const { firstSet } = await callSP("CMSKIOSKGETNEXTDAYSERVICES", [
    Number(canteenId),
    serviceDate,
  ]);
  return firstSet;
};

/**
 * Retrieves next-day published menu items where `ISKIOSK = 1` using stored procedure `CMSGETKIOSKPUBLISHEDMENU`.
 * @param {number|string} canteenId - Canteen ID.
 * @param {string} serviceDate - Target service date (`YYYY-MM-DD`).
 * @param {number|string|null} [serviceId=null] - Optional meal service ID filter.
 * @returns {Promise<Array<Object>>} Published kiosk menu item rows (`firstSet`).
 */
export const getNextDayKioskMenu = async (canteenId, serviceDate, serviceId = null) => {
  const { firstSet } = await callSP("CMSGETKIOSKPUBLISHEDMENU", [
    Number(canteenId),
    serviceDate,
    serviceId ? Number(serviceId) : null,
  ]);
  return firstSet;
};

/**
 * Resolves `USERID` and `CUSTOMERID` from a customer record using stored procedure `CMSGETCUST`.
 * @param {number|string} customerId - Customer ID.
 * @returns {Promise<{CUSTOMERID: number, USERID: number|null}|null>} Minimal customer/user identifier object or `null`.
 */
export const getCustomerUser = async (customerId) => {
  const { firstRow: customer } = await callSP("CMSGETCUST", [Number(customerId)]);
  if (!customer) return null;
  return {
    CUSTOMERID: customer.CUSTOMERID,
    USERID: customer.USERID,
  };
};

/**
 * Retrieves basic booking metadata for validation and authorization using stored procedure `CMSGETBOOKINGBASIC`.
 * @param {number|string} bookingId - Booking ID.
 * @returns {Promise<Object|null>} Basic booking metadata row (`firstRow`).
 */
export const getBookingBasic = async (bookingId) => {
  const { firstRow } = await callSP("CMSGETBOOKINGBASIC", [Number(bookingId)]);
  return firstRow;
};

/**
 * Checks for an existing booking by offline UUID pattern in remarks or by customer, service, and date using stored procedure `CMSCHECKBOOKINGEXISTS`.
 * @param {Object} params - Lookup parameters.
 * @param {number|string|null} [params.customerId=null] - Customer ID.
 * @param {number|string|null} [params.serviceId=null] - Meal service ID.
 * @param {string|null} [params.serviceDate=null] - Service date (`YYYY-MM-DD`).
 * @param {string|null} [params.remarks=null] - Remarks / offline UUID substring.
 * @returns {Promise<Object|null>} Matching booking row (`firstRow`).
 */
export const checkBookingExists = async ({
  customerId = null,
  serviceId = null,
  serviceDate = null,
  remarks = null,
}) => {
  const { firstRow } = await callSP("CMSCHECKBOOKINGEXISTS", [
    customerId ? Number(customerId) : null,
    serviceId ? Number(serviceId) : null,
    serviceDate || null,
    remarks && remarks.trim() ? remarks.trim() : null,
  ]);
  return firstRow;
};

/**
 * Retrieves all active canteens using stored procedure `CMSLISTCANTEEN`.
 * @returns {Promise<Array<Object>>} Active canteen rows filtered from `firstSet`.
 */
export const getActiveCanteens = async () => {
  const { firstSet } = await callSP("CMSLISTCANTEEN", [null]);
  return firstSet.filter(
    (c) => c.STATUSID === 10 || c.STATUSCODE === "ACT"
  );
};

/**
 * Retrieves all meal slots scheduled for today at a canteen using stored procedure `CMSLISTTODAYMEALSLOTS`.
 * @param {number|string} canteenId - Canteen ID.
 * @returns {Promise<Array<Object>>} Today's meal slot rows (`firstSet`).
 */
export const getTodaySlots = async (canteenId) => {
  const { firstSet } = await callSP("CMSLISTTODAYMEALSLOTS", [Number(canteenId)]);
  return firstSet;
};

/**
 * Retrieves the master data bootstrap snapshot for offline kiosk terminals using stored procedure `CMSKIOSKGETBOOTSTRAP`.
 * @param {number|string} [canteenId=1] - Canteen ID.
 * @param {string|null} [today=null] - Target IST date (`YYYY-MM-DD`).
 * @returns {Promise<Object>} Aggregated offline bootstrap payload fetched via `CMSKIOSKGETBOOTSTRAP` and `CMSKSKBS*` single-result-set procedures.
 */
export const getBootstrapPackage = async (canteenId = 1, today = null) => {
  const targetCanteenId = Number(canteenId) || 1;
  const targetDate = today || null;
  return withConnection(async (conn) => {
    const { firstRow: meta } = await conn.callSP("CMSKIOSKGETBOOTSTRAP", [targetCanteenId, targetDate]);
    const { firstSet: customers } = await conn.callSP("CMSKSKBSCUST", []);
    const { firstSet: wallets } = await conn.callSP("CMSKSKBSWALLET", []);
    const { firstSet: daySlots } = await conn.callSP("CMSKSKBSSLOT", [targetCanteenId, targetDate]);
    const { firstSet: menuItems } = await conn.callSP("CMSKSKBSMENU", [targetCanteenId, targetDate]);
    const { firstSet: activeBookings } = await conn.callSP("CMSKSKBSACTBK", [targetCanteenId, targetDate]);
    const { firstSet: todayBookings } = await conn.callSP("CMSKSKBSTDYBK", [targetCanteenId, targetDate]);
    const { firstSet: todayBookItems } = await conn.callSP("CMSKSKBSTDYITM", [targetCanteenId, targetDate]);

    return {
      lastChange: meta?.LAST_CHANGE || null,
      customers: customers || [],
      wallets: wallets || [],
      daySlots: daySlots || [],
      menuItems: menuItems || [],
      activeBookings: activeBookings || [],
      todayBookings: todayBookings || [],
      todayBookItems: todayBookItems || [],
      itemPrices: (await conn.callSP("CMSKSKBSPRICE", [targetCanteenId,targetDate])).firstSet || [],
    };
  });
};

/**
 * Updates a kiosk device's operational status using stored procedure `CMSUPDATEKIOSKSTATUS`.
 * @param {number|string} kioskId - Kiosk device ID.
 * @param {number|string} statusId - Target status ID.
 * @param {number|string} userId - Acting administrator user ID.
 * @returns {Promise<Object|null>} Updated device status row (`firstRow`).
 */
export const updateKioskDeviceStatus = async (kioskId, statusId, userId) => {
  const { firstRow } = await callSP("CMSUPDATEKIOSKSTATUS", [
    Number(kioskId),
    Number(statusId),
    Number(userId),
  ]);
  return firstRow;
};
