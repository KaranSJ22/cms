import * as KioskRepository from "./kiosk.repository.js";
import * as bookingService from "../booking/booking.service.js";
import * as bookingRepository from "../booking/booking.repository.js";
import { loginUser } from "../auth/auth.service.js";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { WalkinService } from "../walkin/walkin.service.js";
import { NotFoundError, BadRequestError, ForbiddenError, UnauthorizedError } from "../../common/errors/appError.js";
import { getTodayIST, getTomorrowIST, toMySQLDate } from "../../utils/dateTime.js";
import { STAFF_ROLES, canAccessCanteen } from "../../utils/roles.js";
import { logger } from "../../utils/logger.js";

/**
 * Resolves kiosk registration and config from the terminal's client IP.
 * @param {string} clientIp - Raw request client IP address.
 * @returns {Promise<Object>} Terminal registration metadata (`registered`, `kioskId`, `canteenId`, `kioskType`, etc.).
 */
export const getKioskConfig = async (clientIp) => {
  const normalizedIp = clientIp?.startsWith("::ffff:") ? clientIp.substring(7) : clientIp;
  const targetIp = normalizedIp === "::1" ? "127.0.0.1" : normalizedIp;

  try {
    const device = await KioskRepository.identifyKioskDevice(targetIp);

    if (!device) {
      return {
        registered: false,
        ipAddress: targetIp,
        message: "This terminal IP is not registered in the CMS Kiosk Device table.",
      };
    }

    return {
      registered: true,
      kioskId: device.KIOSKID,
      deviceCode: device.DEVICECODE,
      deviceName: device.DEVICENAME,
      ipAddress: device.IPADDRESS,
      canteenId: device.CANTEENID,
      canteenName: device.CANTEENNAME,
      canteenCode: device.CANTEENCODE,
      kioskType: device.KIOSKTYPE, // 'STAFF_COUNTER' | 'EMP_SELF_SERVICE'
      isActive: device.ISACTIVE === 1,
    };
  } catch (err) {
    if (err.sqlState === "45000") {
      return {
        registered: false,
        ipAddress: targetIp,
        message: err.message || "Unregistered kiosk terminal",
      };
    }
    logger.error({ targetIp, err }, "Operational failure resolving kiosk config from database");
    throw err;
  }
};

const KIOSK_PASSWORD_TYPES = new Set(["CNT", "CONT", "CONTEMP", "CONTRACT", "VIS", "VISITOR"]);
const KIOSK_WALLET_TYPES = new Set(["CNT", "CONT", "CONTEMP", "VIS", "VISITOR"]);

const createSelfServiceSession = async ({ customerId, userId, authMethod, kiosk }) => {
  const snapshot = await KioskRepository.scanSelfServiceAtomic(
    String(customerId), kiosk?.canteenId || null, kiosk?.kioskId || null
  );
  const customer = snapshot?.customer;
  if (!customer) throw new UnauthorizedError("Customer profile is not active or eligible for kiosk access");

  const typeCode = String(customer.CTYPECODE || "").trim().toUpperCase();
  const walletEligible = KIOSK_WALLET_TYPES.has(typeCode);
  let wallet = null;
  if (walletEligible) {
    const walletRecord = await KioskRepository.getCustomerWallet(customer.CUSTOMERID);
    wallet = {
      balance: walletRecord ? Number(walletRecord.BALANCE) : 0,
      reserved: walletRecord ? Number(walletRecord.RESERVEDAMT || 0) : 0,
      statusId: walletRecord ? walletRecord.STATUSID : 10,
    };
  }

  const token = jwt.sign({
    PURPOSE: "KIOSK_CUSTOMER",
    CUSTOMERID: Number(customer.CUSTOMERID),
    USERID: userId ? Number(userId) : null,
    CTYPECODE: typeCode,
    KIOSKID: Number(kiosk.kioskId),
    AUTHMETHOD: authMethod,
  }, env.JWT_SECRET, { expiresIn: env.KIOSK_CUSTOMER_SESSION_EXPIRES_IN || "5m" });

  return {
    KIOSK_CUSTOMER_SESSION: token,
    customer: {
      customerId: Number(customer.CUSTOMERID),
      displayName: customer.DISPNAME,
      customerTypeCode: typeCode,
      loginId: customer.LOGINID || "",
      isWalletEligible: walletEligible,
    },
    wallet,
    upcomingBookings: snapshot.upcomingBookings || [],
    declinedBookings: [],
    isLiveOnline: true,
  };
};

/** Authenticates a physical RFID access key and creates a kiosk-customer session. */
export const scanSelfService = async ({ RFIDUID }, kiosk) => {
  const rfidUid = String(RFIDUID || "").trim();
  try {
    const key = await KioskRepository.validateSelfServiceRfid(rfidUid);
    if (!key?.CUSTOMERID) throw new UnauthorizedError("This RFID card is not linked to an active customer.");
    return await createSelfServiceSession({
      customerId: key.CUSTOMERID,
      userId: key.USERID,
      authMethod: "RFID",
      kiosk,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) throw error;
    if (error.sqlState === "45000" || Number(error.number) >= 20070 && Number(error.number) <= 20075) {
      throw new UnauthorizedError("This RFID card is not linked to an active customer.");
    }
    throw error;
  }
};

/** Authenticates local contract-employee and visitor accounts for kiosk sign-in. */
export const passwordLoginSelfService = async ({ LOGINID, PASSWORD }, kiosk) => {
  const auth = await loginUser({ LOGINID, PASSWORD });
  const user = auth?.USER;
  const customer = auth?.CUSTOMER;
  const typeCode = String(customer?.CTYPECODE || "").trim().toUpperCase();
  if (!user || !customer || user.AUTHPROV !== "LOCAL" || !KIOSK_PASSWORD_TYPES.has(typeCode)) {
    throw new ForbiddenError("Password sign-in is available only to contract employees and visitors.");
  }

  return createSelfServiceSession({
    customerId: customer.CUSTOMERID,
    userId: user.USERID,
    authMethod: "PASSWORD",
    kiosk,
  });
};

/**
 * Gets tomorrow's available meal services for the self-service kiosk.
 * @param {number|string} canteenId - Canteen ID.
 * @returns {Promise<{targetDate: string, services: Array<Object>}>} Target date and available meal services.
 */
export const getNextDayServices = async (canteenId) => {
  const tomorrow = getTomorrowIST();
  const rows = await KioskRepository.getNextDayServices(canteenId, tomorrow);

  return {
    targetDate: tomorrow,
    services: rows.map((r) => ({
      serviceId: r.SERVICEID,
      serviceCode: r.SERVCODE,
      serviceName: r.SERVNAME,
      startTime: r.STARTTIME,
      endTime: r.ENDTIME,
      totalItems: Number(r.TOTALITEMS || 0),
    })),
  };
};

/**
 * Gets next-day menu published for a canteen where `ISKIOSK = 1`.
 * @param {number|string} canteenId - Canteen ID.
 * @param {string} serviceDate - Target service date (`YYYY-MM-DD`).
 * @param {number|string|null} [serviceId=null] - Optional meal service ID filter.
 * @returns {Promise<Array<Object>>} Raw published kiosk menu rows.
 */
export const getNextDayKioskMenu = async (canteenId, serviceDate, serviceId = null) => {
  return await KioskRepository.getNextDayKioskMenu(canteenId, serviceDate, serviceId);
};

/**
 * Resolves `USERID` and `CUSTOMERID` from `CMS_CUSTOMER`.
 * @param {number|string} customerId - Customer ID.
 * @returns {Promise<{CUSTOMERID: number, USERID: number|null}|null>} Customer/user identifier pair or `null`.
 */
export const getCustomerUser = async (customerId) => {
  return await KioskRepository.getCustomerUser(customerId);
};

/**
 * Retrieves basic booking metadata for validation and authorization.
 * @param {number|string} bookingId - Booking ID.
 * @returns {Promise<Object|null>} Basic booking metadata row.
 */
export const getBookingBasic = async (bookingId) => {
  return await KioskRepository.getBookingBasic(bookingId);
};

/**
 * Gets tomorrow's kiosk-enabled menu grouped by meal service for self-service pre-booking.
 * @param {number|string} canteenId - Canteen ID.
 * @param {number|string|null} [serviceId=null] - Optional meal service ID filter.
 * @returns {Promise<{targetDate: string, services: Array<Object>}>} Grouped next-day menu by meal service.
 */
export const getNextDayMenu = async (canteenId, serviceId = null) => {
  const tomorrow = getTomorrowIST();
  const items = await getNextDayKioskMenu(canteenId, tomorrow, serviceId);

  // Group items by meal service
  const serviceMap = new Map();
  for (const item of items) {
    if (!serviceMap.has(item.SERVICEID)) {
      serviceMap.set(item.SERVICEID, {
        serviceId: item.SERVICEID,
        serviceName: item.SERVNAME,
        startTime: item.STARTTIME,
        endTime: item.ENDTIME,
        serviceDate: tomorrow,
        items: [],
      });
    }
    serviceMap.get(item.SERVICEID).items.push({
      dayMenuId: item.DAYMENUID,
      daySlotId: item.DAYSLOTID,
      menuItemId: item.MENUITEMID,
      menuCode: item.MENUCODE,
      shortName: item.SHORTNAME,
      itemName: item.ITEMNAME,
      itemDesc: item.ITEMDESC,
      rate: Number(item.RATE || 0),
      bookUntil: item.BOOKUNTIL,
      cancelUntil: item.CANCELUNTIL,
      availQty: item.AVAILQTY,
      maxQty: item.MAXQTY,
    });
  }

  return {
    targetDate: tomorrow,
    services: Array.from(serviceMap.values()),
  };
};

/**
 * Creates a next-day self-service pre-booking with idempotency and duplicate-booking guards.
 * @param {Object} data - Booking creation payload (`SERVICEDATE`, `SERVICEID`, `CUSTOMERID`, `ITEMS`, optional `OFFLINEUUID`).
 * @param {Object|null} [kiosk=null] - Resolved kiosk context from device middleware.
 * @returns {Promise<Object>} Created or existing booking summary (`bookId`, `bookNo`, `totalAmount`, `walletBalance`).
 */
export const bookNextDay = async (data, kiosk = null, kioskCustomer = null) => {
  const customerId = Number(kioskCustomer?.CUSTOMERID);
  if (!customerId) throw new UnauthorizedError("Kiosk customer sign-in is required");
  const today = getTodayIST();
  const serviceDate = toMySQLDate(data.SERVICEDATE);

  // Strict Constraint: Kiosk pre-booking is allowed ONLY for tomorrow or later
  if (serviceDate <= today) {
    throw new BadRequestError(
      "Self-service kiosk bookings are strictly allowed for tomorrow or upcoming days. Same-day bookings cannot be created at this terminal."
    );
  }

  const offlineUuid = data.OFFLINEUUID || data.offlineUuid || null;
  const kioskCode = data.KIOSKCODE || data.kioskCode || kiosk?.deviceCode || "KIOSK";

  const cleanUuid = offlineUuid ? String(offlineUuid).trim() : null;
  // 1. Idempotency Guard: Check if booking with this offlineUuid already exists
  if (cleanUuid && cleanUuid.length >= 8) {
    const match = await KioskRepository.checkBookingExists({ remarks: cleanUuid });

    if (match) {
      const walletRow = await KioskRepository.getCustomerWallet(customerId);

      return {
        bookId: match.BOOKID,
        bookNo: match.BOOKNO,
        serviceId: match.SERVICEID,
        serviceDate: match.SERVICEDATE ? String(match.SERVICEDATE).slice(0, 10) : serviceDate,
        totalAmount: Number(match.TOTALAMOUNT || 0),
        walletBalance: walletRow ? Number(walletRow.BALANCE) : null,
        isOfflineRecord: false,
      };
    }
  }

  // 2. Prevent duplicate bookings: Check if customer already has an active booking for this service & date
  const existing = await KioskRepository.checkBookingExists({
    customerId,
    serviceId: data.SERVICEID,
    serviceDate,
  });

  if (existing) {
    throw new BadRequestError(
      `You already have an active booking (${existing.BOOKNO}) for this meal service on ${serviceDate}. Duplicate bookings for the same service are not allowed.`
    );
  }

  const formattedItems = (data.ITEMS || []).map((item) => ({
    DAYMENUID: item.DAYMENUID || item.dayMenuId,
    MENUITEMID: item.MENUITEMID || item.menuItemId,
    QTY: item.QTY || item.qty,
  }));

  // Resolve user id from customer record
  const customerRow = await getCustomerUser(customerId);
  const userId = customerRow?.USERID || data.STAFFUSERID || kiosk?.staffUserId || null;
  if (!userId) {
    throw new BadRequestError("Customer account is not linked to a user for self-service booking");
  }

  const remarks = offlineUuid
    ? `KIOSK_ONLINE [${kioskCode}:${offlineUuid}]`
    : `Booked via Self-Service Kiosk [${kioskCode}]`;

  const bookingResult = await bookingService.createBooking(
    {
      PBOOKTYPECODE: "KS", // Kiosk Booking type
      PSERVICEID: data.SERVICEID,
      PSERVICEDATE: serviceDate,
      PCUSTOMERID: customerId,
      PITEMSJSON: formattedItems,
      PKIOSKID: kiosk?.kioskId || null,
      PREMARKS: remarks,
    },
    { USERID: userId, CUSTOMERID: customerId }
  );

  const createdRow = bookingResult?.[0]?.[0] || bookingResult?.[0] || bookingResult;
  const bookId = createdRow?.BOOKID || createdRow?.bookId;
  let bookNo = createdRow?.BOOKNO || createdRow?.bookNo;
  let totalAmount = 0;

  if (bookId) {
    const saved = await KioskRepository.getBookingBasic(bookId);
    if (saved) {
      bookNo = saved.BOOKNO;
      totalAmount = Number(saved.TOTALAMOUNT || 0);
    }
  }

  const walletRow = await KioskRepository.getCustomerWallet(customerId);

  return {
    bookId,
    bookNo,
    serviceId: data.SERVICEID,
    serviceDate,
    totalAmount,
    walletBalance: walletRow ? Number(walletRow.BALANCE) : null,
    isOfflineRecord: false,
  };
};

/**
 * Retrieves detailed booking header and line items for editing at a kiosk.
 * @param {number|string} bookingId - Booking ID.
 * @param {number|string|null} [customerId=null] - Optional customer ID for ownership verification.
 * @returns {Promise<{booking: Object, items: Array<Object>}>} Booking header and item list.
 */
export const getKioskBookingDetails = async (bookingId, customerId) => {
  if (!customerId) {
    throw new BadRequestError("Customer ID is required to view booking details");
  }
  const bookingInfo = await bookingRepository.getBooking(Number(bookingId));
  if (!bookingInfo || !bookingInfo.HEADER) {
    throw new NotFoundError("Booking not found");
  }

  if (Number(bookingInfo.HEADER.CUSTOMERID) !== Number(customerId)) {
    throw new ForbiddenError("You do not have permission to view this booking");
  }

  return {
    booking: bookingInfo.HEADER,
    items: bookingInfo.ITEMS || [],
  };
};

/**
 * Updates an active booking from a Self-Service Kiosk before cutoff.
 * @param {Object} data - Update payload (`BOOKINGID`, `CUSTOMERID`, `ITEMS`).
 * @param {Object|null} [kiosk=null] - Resolved kiosk context.
 * @returns {Promise<*>} Result from booking item update.
 */
export const updateKioskBooking = async (data, kiosk = null, kioskCustomer = null) => {
  const bookingId = Number(data.BOOKINGID);
  const customerId = Number(kioskCustomer?.CUSTOMERID);
  if (!customerId) throw new UnauthorizedError("Kiosk customer sign-in is required");

  const booking = await getBookingBasic(bookingId);
  if (!booking) {
    throw new NotFoundError("Booking not found");
  }
  if (Number(booking.CUSTOMERID) !== customerId) {
    throw new ForbiddenError("You do not have permission to modify this booking");
  }
  if (booking.STATUSID !== 30) {
    throw new BadRequestError("Only active/created bookings (CRT) can be edited");
  }

  // Resolve user id from customer record
  const customerRow = await getCustomerUser(customerId);
  const userId = customerRow?.USERID;
  if (!userId) {
    throw new BadRequestError("Customer account is not linked to a user for self-service booking updates");
  }

  const formattedItems = (data.ITEMS || []).map((item) => ({
    DAYMENUID: Number(item.DAYMENUID || item.dayMenuId),
    QTY: Number(item.QTY || item.qty),
  }));

  const result = await bookingRepository.updateBookingItem({
    PBOOKINGID: bookingId,
    PITEMSJSON: formattedItems,
    PCHANGEDBY: userId,
  });

  return result;
};

/**
 * Cancels an active booking from a Self-Service Kiosk.
 * @param {Object} data - Cancellation payload (`BOOKINGID`, `CUSTOMERID`, optional `CANCELREASON`).
 * @param {Object|null} [kiosk=null] - Resolved kiosk context.
 * @returns {Promise<Array<Array<Object>>>} Result sets from `CMSCANCELBOOK`.
 */
export const cancelKioskBooking = async (data, kiosk = null, kioskCustomer = null) => {
  const bookingId = Number(data.BOOKINGID);
  const customerId = Number(kioskCustomer?.CUSTOMERID);
  if (!customerId) throw new UnauthorizedError("Kiosk customer sign-in is required");

  // Verify booking belongs to this customer and is still active
  const booking = await getBookingBasic(bookingId);

  if (!booking) {
    throw new NotFoundError("Booking not found");
  }
  if (Number(booking.CUSTOMERID) !== customerId) {
    throw new ForbiddenError("You do not have permission to cancel this booking");
  }
  if (booking.STATUSID !== 30) {
    throw new BadRequestError("Only active/created bookings (CRT) can be cancelled");
  }

  // Resolve user id for audit tracking
  const customerRow = await getCustomerUser(customerId);
  const userId = customerRow?.USERID;
  if (!userId) {
    throw new BadRequestError("Customer account is not linked to a user for self-service cancellation");
  }

  const result = await KioskRepository.cancelBooking(
    bookingId,
    userId,
    data.CANCELREASON || `Cancelled at Kiosk [${kiosk?.deviceCode || "Self-Service"}]`
  );

  return result;
};

/**
 * Cancels an active booking at a serving counter by staff with attribution and automatic refund.
 * @param {number|string} bookingId - Booking ID.
 * @param {number|string} userId - Acting staff user ID.
 * @param {string} [reason="Cancelled at Serving Counter"] - Cancellation reason.
 * @returns {Promise<Array<Array<Object>>>} Result sets from `CMSCANCELBOOK`.
 */
export const cancelCounterBooking = async (
  bookingId,
  userId,
  reason = "Cancelled at Serving Counter",
  user = null
) => {
  const booking = await getBookingBasic(Number(bookingId));
  if (!booking) {
    throw new NotFoundError("Booking not found");
  }
  if (user && booking.CANTEENID && !canAccessCanteen(user, booking.CANTEENID, STAFF_ROLES)) {
    throw new ForbiddenError("You are not assigned to this booking's canteen");
  }
  if (booking.STATUSID === 32) {
    throw new BadRequestError("Cannot cancel an already served booking");
  }
  if (booking.STATUSID === 33) {
    throw new BadRequestError("Booking is already cancelled");
  }

  return await KioskRepository.cancelBooking(Number(bookingId), Number(userId), reason, true);
};


/**
 * Records a kiosk hardware heartbeat.
 * @param {number|string} kioskId - Kiosk device ID.
 * @param {string} clientIp - Client IP address.
 * @returns {Promise<Array<Array<Object>>>} Result sets from `CMSHEARTBEATKIOSK`.
 */
export const recordHeartbeat = async (kioskId, clientIp) => {
  return await KioskRepository.recordHeartbeat(kioskId, clientIp);
};

/**
 * Gets the currently active or next upcoming meal slot for a kiosk terminal.
 * @param {number|string|null} [canteenId=null] - Optional canteen ID.
 * @param {number|string|null} [kioskId=null] - Optional kiosk device ID.
 * @returns {Promise<Object|null>} Current/upcoming meal slot record.
 */
export const getCurrentSlot = async (canteenId = null, kioskId = null) => {
  return await KioskRepository.getCurrentSlot(canteenId, kioskId);
};

/**
 * Resolves an active booking for a serving counter with meal-slot and time-window awareness.
 * @param {string} identifier - Booking number, employee/contract code, or RFID key.
 * @param {number|string|null} [canteenId=null] - Optional canteen ID.
 * @param {number|string|null} [kioskId=null] - Optional kiosk device ID.
 * @param {number|string|null} [daySlotId=null] - Optional day slot ID.
 * @returns {Promise<{HEADER: Object, ITEMS: Array<Object>}>} Resolved booking header and items.
 */
export const resolveServingBooking = async (identifier, canteenId = null, kioskId = null, daySlotId = null) => {
  const booking = await KioskRepository.resolveKioskBooking(identifier, canteenId, kioskId, daySlotId);
  if (!booking) {
    throw new NotFoundError("No active booking found for this identifier in this canteen facility");
  }
  return booking;
};

/**
 * Marks a booking as served from the kiosk terminal with operator attribution.
 * @param {number|string} bookingId - Booking ID.
 * @param {number|string} userId - Serving staff user ID.
 * @param {number|string|null} [kioskId=null] - Optional kiosk device ID.
 * @returns {Promise<Object|null>} Serve result record.
 */
export const serveBooking = async (bookingId, userId, kioskId = null, user = null) => {
  const booking = await bookingService.getBooking(bookingId, user);
  const servDate = booking?.HEADER?.SERVICEDATE;
  if (servDate) {
    const servDateStr = toMySQLDate(servDate);
    const todayStr = getTodayIST();

    if (servDateStr && servDateStr > todayStr) {
      throw new BadRequestError(
        `Cannot serve a future booking before its scheduled date (Scheduled: ${servDateStr}, Today: ${todayStr})`
      );
    }
  }

  return await KioskRepository.serveKioskBooking(bookingId, userId, kioskId);
};

/**
 * Retrieves all active canteens.
 * @returns {Promise<Array<Object>>} Active canteen records.
 */
export const getActiveCanteens = async () => {
  return await KioskRepository.getActiveCanteens();
};

/**
 * Retrieves all meal slots scheduled for today at a canteen.
 * @param {number|string} canteenId - Canteen ID.
 * @returns {Promise<Array<Object>>} Today's meal slot records.
 */
export const getTodaySlots = async (canteenId) => {
  return await KioskRepository.getTodaySlots(canteenId);
};

/**
 * Builds the master data bootstrap snapshot for offline kiosk terminals, supporting `since` delta checks.
 * @param {number|string} [canteenId=1] - Canteen ID.
 * @param {string|null} [since=null] - Optional ISO timestamp for conditional 304 check.
 * @returns {Promise<Object>} Bootstrap payload or `{ notModified: true, lastModified }` when unchanged.
 */
export const getBootstrapPackage = async (canteenId = 1) => {
  const effectiveCanteenId = Number(canteenId) || 1;
  const today = getTodayIST();

  const pkg = await KioskRepository.getBootstrapPackage(effectiveCanteenId, today);

  const rawLastChange = pkg.lastChange;
  const lastChangeDate = rawLastChange ? new Date(rawLastChange) : null;
  const lastModifiedIso = lastChangeDate && !isNaN(lastChangeDate.getTime()) 
    ? lastChangeDate.toISOString() 
    : new Date().toISOString();

  // Wallet and eligibility changes are not all represented by the master timestamp.
  return {
    notModified: false,
    lastModified: lastModifiedIso,
    canteenId: effectiveCanteenId,
    syncedAt: new Date().toISOString(),
    customers: pkg.customers,
    wallets: pkg.wallets,
    daySlots: pkg.daySlots,
    menuItems: pkg.menuItems,
    activeBookings: pkg.activeBookings,
    todayBookings: pkg.todayBookings,
    todayBookItems: pkg.todayBookItems,
    itemPrices: pkg.itemPrices,
  };
};

/**
 * Ingests a batch of offline pre-bookings enqueued by a kiosk outbox with idempotency checks.
 * @param {Object} params - Sync batch payload.
 * @param {string} [params.kioskCode] - Originating kiosk device code.
 * @param {string} [params.batchId] - Outbox batch identifier.
 * @param {Array<Object>} [params.items=[]] - Offline booking items to synchronize.
 * @param {Object|null} [kiosk=null] - Resolved kiosk context.
 * @returns {Promise<{results: Array<Object>}>} Per-item synchronization status array (`SYNCED` or `REJECTED`).
 */
export const syncOfflineBatch = async ({ kioskCode, batchId, items = [] }, kiosk = null) => {
  const results = [];

  for (const item of items) {
    const {
      offlineUuid,
      tokenNo,
      customerId,
      serviceId,
      servDate,
      items: orderItems,
      totalAmount,
      paymentMethod,
    } = item;

    try {
      const normalizedDate = toMySQLDate(servDate);
      const today = getTodayIST();
      if (!normalizedDate || normalizedDate <= today) {
        throw new BadRequestError("Offline kiosk pre-bookings are only allowed for tomorrow or upcoming days");
      }

      const cleanOfflineUuid = offlineUuid ? String(offlineUuid).trim() : null;
      // 1. Primary Idempotency Check: check if offlineUuid was already recorded in REMARKS
      let existingBooking = null;
      if (cleanOfflineUuid && cleanOfflineUuid.length >= 8) {
        existingBooking = await KioskRepository.checkBookingExists({ remarks: cleanOfflineUuid });
      }

      // Secondary check: check if already booked for this customer + service + date
      if (!existingBooking) {
        const competing = await KioskRepository.checkBookingExists({
          customerId,
          serviceId,
          serviceDate: normalizedDate,
        });
        if (competing) throw new BadRequestError("Another booking exists for this service.");
      }

      if (existingBooking) {
        results.push({
          offlineUuid,
          status: "SYNCED",
          bookId: existingBooking.BOOKID,
          bookNo: existingBooking.BOOKNO,
          message: "Already processed previously (Idempotent)",
        });
        continue;
      }

      // 2. Format items for booking creation
      const formattedItems = (orderItems || []).map((i) => ({
        DAYMENUID: i.dayMenuId || i.DAYMENUID,
        MENUITEMID: i.menuItemId || i.MENUITEMID,
        QTY: i.quantity || i.qty || i.QTY || 1,
      }));

      const customerRow = await getCustomerUser(customerId);
      const userId = customerRow?.USERID;
      if (!userId) {
        throw new BadRequestError("Customer account is not linked to a user for offline booking sync");
      }

      const created = await bookingService.createBooking(
        {
          PBOOKTYPECODE: "KS",
          PSERVICEID: serviceId,
          PSERVICEDATE: normalizedDate,
          PCUSTOMERID: customerId,
          PITEMSJSON: formattedItems,
          PKIOSKID: kiosk?.kioskId || null,
          PREMARKS: `OFFLINE_SYNC [${kioskCode || "K1"}:${cleanOfflineUuid || ""}]`,
        },
        { USERID: userId, CUSTOMERID: customerId }
      );

      results.push({
        offlineUuid,
        status: "SYNCED",
        bookId: created.BOOKID,
        bookNo: created.BOOKNO,
        message: "Offline booking synchronized successfully",
      });
    } catch (err) {
      results.push({
        offlineUuid,
        status: "REJECTED",
        errorCode: err.code || "SYNC_ERROR",
        message: err.message || "Failed to sync offline booking",
      });
    }
  }

  return { results };
};

/**
 * Ingests a batch of offline serving events (`SERVE`, `WALKIN_SERVE`, `CANCEL`) from a kiosk outbox.
 * @param {Object} params - Serving events batch payload.
 * @param {string} [params.kioskCode] - Originating kiosk device code.
 * @param {string} [params.batchId] - Outbox batch identifier.
 * @param {Array<Object>} [params.events=[]] - Offline serving events to synchronize.
 * @param {Object|null} [kiosk=null] - Resolved kiosk context.
 * @returns {Promise<{results: Array<Object>}>} Per-event synchronization status array (`SYNCED` or `REJECTED`).
 */
export const syncServingEventsBatch = async ({ kioskCode, batchId, events = [] }, kiosk = null) => {
  const results = [];

  for (const event of events) {
    const { eventUuid, eventType, payload = {} } = event;

    try {
      if (eventType === "SERVE") {
        const { bookingId, kioskId, servedBy } = payload;
        const effectiveKioskId = kioskId || kiosk?.kioskId || null;
        const effectiveUserId = Number(servedBy);
        if (!Number.isInteger(effectiveUserId) || effectiveUserId <= 0) {
          throw new BadRequestError("Serving operator user ID (servedBy) is required");
        }

        // Check if booking is already marked as served in central
        const existing = await KioskRepository.getBookingBasic(bookingId);

        if (existing && (existing.STATUSCODE === "SRV" || existing.STATUSID === 32)) {
          results.push({
            eventUuid,
            status: "SYNCED",
            message: "Booking already marked as served (Idempotent)",
          });
          continue;
        }

        if (!existing) {
          results.push({
            eventUuid,
            status: "REJECTED",
            message: `Booking #${bookingId} not found in central database`,
          });
          continue;
        }

        // Call standard kiosk serve procedure
        await KioskRepository.serveKioskBooking(bookingId, effectiveUserId, effectiveKioskId);

        results.push({
          eventUuid,
          status: "SYNCED",
          message: "Serving event synchronized successfully",
        });
      } else if (eventType === "WALKIN_SERVE") {
        const { offlineUuid, customerId, canteenId, serviceId, items = [], staffUserId } = payload;
        const targetUuid = (offlineUuid || eventUuid || "").trim();

        // Idempotency check via REMARKS
        const existingWalkin =
          targetUuid.length >= 8
            ? await KioskRepository.checkBookingExists({ remarks: targetUuid })
            : null;

        if (existingWalkin) {
          results.push({
            eventUuid,
            status: "SYNCED",
            bookId: existingWalkin.BOOKID,
            bookNo: existingWalkin.BOOKNO,
            message: "Walk-in already processed (Idempotent)",
          });
          continue;
        }

        const effectiveUserId = Number(staffUserId);
        if (!Number.isInteger(effectiveUserId) || effectiveUserId <= 0) {
          throw new BadRequestError("Staff operator user ID (staffUserId) is required for walk-in sync");
        }
        const result = await WalkinService.serveWalkin(
          {
            customerId: Number(customerId),
            canteenId: Number(canteenId || kiosk?.canteenId || 1),
            serviceId: Number(serviceId),
            items: items.map((i) => ({
              dayMenuId: Number(i.dayMenuId),
              qty: Number(i.qty || 1),
            })),
            offlineUuid: targetUuid,
          },
          effectiveUserId
        );

        results.push({
          eventUuid,
          status: "SYNCED",
          bookId: result.bookingId,
          bookNo: result.bookNo,
          message: "Walk-in serving synchronized successfully",
        });
      } else if (eventType === "CANCEL") {
        const { bookingId, customerId, cancelledBy, cancelReason } = payload;
        const cleanBookId = Number(bookingId);

        // Check if booking exists in central database
        const existing = await KioskRepository.getBookingBasic(cleanBookId);

        if (!existing) {
          results.push({
            eventUuid,
            status: "SYNCED",
            message: `Booking #${cleanBookId} not found in central database (Idempotent)`,
          });
          continue;
        }

        // Idempotency: already cancelled
        if (existing.STATUSCODE === "CAN" || existing.STATUSID === 60 || existing.STATUSID === 33) {
          results.push({
            eventUuid,
            status: "SYNCED",
            message: "Booking already marked as cancelled (Idempotent)",
          });
          continue;
        }

        // If already served, cannot cancel
        if (existing.STATUSCODE === "SRV" || existing.STATUSID === 32) {
          results.push({
            eventUuid,
            status: "REJECTED",
            message: "Cannot cancel booking: already marked as served",
          });
          continue;
        }

        // Resolve user id for audit tracking
        let effectiveUserId = cancelledBy ? Number(cancelledBy) : null;
        if (!effectiveUserId && customerId) {
          const customerRow = await getCustomerUser(Number(customerId));
          effectiveUserId = customerRow?.USERID || null;
        }
        if (!effectiveUserId) {
          throw new BadRequestError("Cancellation operator or customer user ID is required");
        }

        const isCounterStaffCancel =
          kiosk?.kioskType === "STAFF_COUNTER" ||
          (Boolean(cancelledBy) && Boolean(customerId) && Number(cancelledBy) !== Number(customerId));

        await KioskRepository.cancelBooking(
          cleanBookId,
          effectiveUserId,
          cancelReason || `Cancelled offline at Kiosk [${kioskCode || kiosk?.deviceCode || "Kiosk"}]`,
          isCounterStaffCancel
        );

        results.push({
          eventUuid,
          status: "SYNCED",
          message: "Booking cancellation synchronized successfully",
        });
      } else {
        results.push({
          eventUuid,
          status: "REJECTED",
          message: `Unknown event type: ${eventType}`,
        });
      }
    } catch (err) {
      results.push({
        eventUuid,
        status: "REJECTED",
        errorCode: err.code || "SYNC_ERROR",
        message: err.message || "Failed to process serving event",
      });
    }
  }

  return { results };
};

// ============================================================
// Hardware Kiosk Fleet Management (SYSADM)
// ============================================================

/**
 * Lists registered kiosk hardware devices, optionally filtered by canteen.
 * @param {number|string|null} [canteenId=null] - Optional canteen ID filter.
 * @returns {Promise<Array<Object>>} Registered kiosk device records.
 */
export const listKioskDevices = async (canteenId = null) => {
  const devices = await KioskRepository.listKioskDevices(canteenId || null);
  return devices;
};

/**
 * Registers or updates a hardware kiosk terminal device.
 * @param {Object} deviceData - Device registration payload.
 * @param {number|string} userId - Acting administrator user ID.
 * @returns {Promise<Object|null>} Registered/updated kiosk device record.
 */
export const registerKioskDevice = async (deviceData, userId) => {
  const result = await KioskRepository.registerKioskDevice({
    ...deviceData,
    USERID: userId,
  });
  return result;
};

/**
 * Retrieves details for a single kiosk device by ID.
 * @param {number|string} kioskId - Kiosk device ID.
 * @returns {Promise<Object>} Matching kiosk device record.
 */
export const getKioskDeviceDetails = async (kioskId) => {
  const devices = await KioskRepository.listKioskDevices(null);
  const found = devices.find((d) => Number(d.KIOSKID) === Number(kioskId));
  if (!found) {
    throw new NotFoundError(`Kiosk device with ID ${kioskId} not found`);
  }
  return found;
};

/**
 * Updates the operational status of a kiosk device and returns its updated details.
 * @param {number|string} kioskId - Kiosk device ID.
 * @param {number|string} statusId - Target status ID.
 * @param {number|string} userId - Acting administrator user ID.
 * @returns {Promise<Object>} Updated kiosk device record.
 */
export const updateKioskDeviceStatus = async (kioskId, statusId, userId) => {
  try {
    await KioskRepository.updateKioskDeviceStatus(kioskId, statusId, userId);
  } catch (err) {
    if (err.message && err.message.toLowerCase().includes("not found")) {
      throw new NotFoundError(`Kiosk device with ID ${kioskId} not found`);
    }
    throw err;
  }
  return getKioskDeviceDetails(kioskId);
};

/**
 * Computes fleet-wide kiosk health telemetry (`ONLINE`, `STALE`, `OFFLINE`) from last heartbeat timestamps.
 * @returns {Promise<{TOTAL_DEVICES: number, ONLINE: number, STALE: number, OFFLINE: number, DEVICES: Array<Object>}>} Fleet health summary and enriched device list.
 */
export const getKioskFleetTelemetry = async () => {
  const devices = await KioskRepository.listKioskDevices(null);
  const now = Date.now();

  let onlineCount = 0;
  let staleCount = 0;
  let offlineCount = 0;

  const enriched = devices.map((d) => {
    let health = "OFFLINE";
    if (d.LASTHEARTBEATAT) {
      const diffMs = now - new Date(d.LASTHEARTBEATAT).getTime();
      const diffMins = diffMs / (1000 * 60);
      if (diffMins <= 5) {
        health = "ONLINE";
        onlineCount++;
      } else if (diffMins <= 30) {
        health = "STALE";
        staleCount++;
      } else {
        health = "OFFLINE";
        offlineCount++;
      }
    } else {
      offlineCount++;
    }

    return {
      ...d,
      HEALTH_STATUS: health,
    };
  });

  return {
    TOTAL_DEVICES: devices.length,
    ONLINE: onlineCount,
    STALE: staleCount,
    OFFLINE: offlineCount,
    DEVICES: enriched,
  };
};



