import * as KioskRepository from "./kiosk.repository.js";
import { centralClient } from "../sync/sync.client.js";
import { BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } from "../../common/errors/appError.js";
import { WALLET_ELIGIBLE_TYPES } from "../../config/constants.js";
import { getTodayIST, getTomorrowIST } from "../../utils/dateTime.js";
import { logger } from "../../utils/logger.js";
import { createCustomerSession } from "./customerSession.js";
import { env } from "../../config/env.js";
import * as SyncRepository from "../sync/sync.repository.js";

/**
 * Resolves employee profile from local SQLite cache
 */
export const getLocalEmployeeProfile = (identifier) => {
  const verifiedAt = SyncRepository.getMeta("last_master_sync_verified_at");
  const verifiedTime = verifiedAt ? Date.parse(verifiedAt) : NaN;
  const maxAgeMs = env.OFFLINE_RFID_MAX_AGE_HOURS * 60 * 60 * 1000;
  if (!Number.isFinite(verifiedTime) || Date.now() - verifiedTime > maxAgeMs) {
    throw new UnauthorizedError("Offline sign-in is unavailable because kiosk customer data is out of date. Reconnect to CMS.");
  }

  const customer = KioskRepository.findCustomerByRfidUid(identifier);
  if (!customer) {
    throw new NotFoundError(
      `Employee or visitor with badge "${identifier}" was not found in the local kiosk cache.`
    );
  }

  const isWalletEligible = WALLET_ELIGIBLE_TYPES.includes(customer.ctype_code);
  let wallet = null;

  if (isWalletEligible) {
    const cachedWallet = KioskRepository.getCustomerWallet(customer.customer_id);
    wallet = {
      balance: cachedWallet ? Number(cachedWallet.balance) : 0.0,
      statusId: cachedWallet ? cachedWallet.status_id : 10,
    };
  }

  const today = getTodayIST();
  const { cachedRows, outboxRows } = KioskRepository.getCustomerActiveBookings(
    customer.customer_id,
    today
  );

  // Set of outbox slot keys to exclude duplicate guard entries from cachedRows
  const outboxSlotKeys = new Set(
    outboxRows.map((r) => `${r.service_id}:${r.serv_date}`)
  );

  // Normalize upcoming bookings for React UI
  const upcomingBookings = [
    ...outboxRows.map((r) => ({
      bookId: r.offline_uuid,
      bookNo: r.token_no || `OFF-${String(r.offline_uuid).slice(0, 8).toUpperCase()}`,
      serviceId: r.service_id,
      serviceName: r.service_name || "Meal Service",
      serviceDate: r.serv_date,
      totalAmount: r.total_amount,
      syncStatus: r.sync_status,
      isLocalOutbox: true,
    })),
    ...cachedRows
      .filter((r) => !outboxSlotKeys.has(`${r.service_id}:${r.serv_date}`))
      .map((r) => {
        const isOffline = !r.book_id;
        const displayNo = r.token_no || (r.book_id ? `B-${r.book_id}` : "PENDING");
        return {
          bookId: String(r.book_id || r.token_no || `SLOT-${r.service_id}-${r.serv_date}`),
          bookNo: displayNo,
          serviceId: r.service_id,
          serviceName: r.service_name || "Meal Service",
          serviceDate: r.serv_date,
          syncStatus: isOffline ? "PENDING" : "CONFIRMED",
          isLocalOutbox: isOffline,
        };
      }),
  ];

  // Retrieve recent declined bookings to alert employee
  const declinedRows = KioskRepository.getRecentDeclinedBookings(
    customer.customer_id,
    today
  );

  const declinedBookings = declinedRows.map((r) => ({
    bookId: r.offline_uuid,
    serviceId: r.service_id,
    serviceName: r.service_name || "Meal Service",
    serviceDate: r.serv_date,
    totalAmount: r.total_amount,
    syncError: r.sync_error || "Declined by central server",
    createdAt: r.created_at,
  }));

  return {
    customer: {
      customerId: customer.customer_id,
      displayName: customer.disp_name,
      customerTypeCode: customer.ctype_code,
      customerTypeName: customer.ctype_name || "Employee",
      loginId: customer.login_id || String(customer.customer_id),
      rfidUid: customer.rfid_uid || null,
      isWalletEligible,
    },
    wallet,
    upcomingBookings,
    declinedBookings,
    isLiveOnline: false,
  };
};

/**
 * Scan RFID / Employee ID at local Kiosk (Direct-First with Local Cache Fallback)
 */
export const scanEmployee = async (rfidUid) => {
  const cleanRfidUid = String(rfidUid || "").trim().toUpperCase();
  if (!/^(?:[0-9A-F]{8}|[0-9A-F]{2}(?::[0-9A-F]{2}){3})$/.test(cleanRfidUid)) {
    throw new BadRequestError("A valid RFID tap is required.");
  }

  // 1. Direct Central Scan (1.5s Intranet Timeout)
  try {
    const res = await centralClient.post("/kiosk/self-service/scan", { RFIDUID: cleanRfidUid }, { timeout: 1500 });
    const liveData = res.data?.DATA || res.data;

    if (liveData && liveData.customer) {
      // Opportunistically update local SQLite cache with live central data
      try {
        KioskRepository.upsertCustomerCache(liveData.customer);
        if (liveData.wallet) {
          KioskRepository.upsertWalletCache(liveData.customer.customerId, liveData.wallet);
          const reconciled = KioskRepository.getCustomerWallet(liveData.customer.customerId);
          if (reconciled && liveData.wallet.balance != null) {
            liveData.wallet = { ...liveData.wallet, balance: Number(reconciled.balance) };
          }
        }
      } catch (cacheErr) {
        logger.warn({ err: cacheErr.message }, "Failed to update local cache from live scan");
      }

      // Check if there are any locally queued outbox bookings still pending sync
      const today = getTodayIST();
      const { outboxRows } = KioskRepository.getCustomerActiveBookings(
        liveData.customer.customerId,
        today
      );

      const pendingOutbox = outboxRows.map((r) => ({
        bookId: r.offline_uuid,
        bookNo: r.token_no,
        serviceId: r.service_id,
        serviceName: r.service_name,
        serviceDate: r.serv_date,
        totalAmount: r.total_amount,
        syncStatus: r.sync_status,
        isLocalOutbox: true,
      }));

      // Merge local outbox records with confirmed central bookings (only active CRT bookings)
      const combinedBookings = [
        ...pendingOutbox,
        ...(liveData.upcomingBookings || [])
          .filter((b) => (b.STATUSCODE || b.statusCode || "CRT") === "CRT")
          .map((b) => ({
            bookId: b.BOOKID || b.bookId,
            bookNo: b.BOOKNO || b.bookNo,
            serviceId: b.SERVICEID || b.serviceId,
            serviceName: b.SERVNAME || b.serviceName,
            serviceDate: b.SERVICEDATE ? String(b.SERVICEDATE).slice(0, 10) : b.serviceDate,
            totalAmount: b.TOTALAMOUNT != null ? Number(b.TOTALAMOUNT) : b.totalAmount,
            statusCode: b.STATUSCODE || b.statusCode || "CRT",
            isLocalOutbox: false,
          })),
      ];

      const result = {
        customer: { ...liveData.customer, rfidUid: cleanRfidUid },
        wallet: liveData.wallet,
        upcomingBookings: combinedBookings,
        declinedBookings: liveData.declinedBookings || [],
        isLiveOnline: true,
      };
      return createCustomerSession(result, liveData.KIOSK_CUSTOMER_SESSION);
    }
  } catch (netErr) {
    const status = netErr.response?.status;
    if (status && ![502, 503, 504].includes(status)) {
      const message = netErr.response?.data?.MESSAGE || netErr.response?.data?.message || "RFID sign-in was rejected by CMS.";
      if (status === 404) throw new NotFoundError(message);
      if (status === 401) throw new UnauthorizedError(message);
      if (status === 403) throw new ForbiddenError(message);
      throw new BadRequestError(message);
    }
    logger.warn({ err: netErr.message }, "Central scan timed out or offline; reading SQLite cache");
  }

  // 2. Offline Fallback: Read from local SQLite cache
  const localProfile = getLocalEmployeeProfile(cleanRfidUid);
  return createCustomerSession({ ...localProfile, customer: { ...localProfile.customer, rfidUid: cleanRfidUid } });
};

const PASSWORD_LOGIN_TYPES = new Set(["CNT", "CONT", "CONTEMP", "CONTRACT", "VIS", "VISITOR"]);

/** Password sign-in is online-only and permitted only for local contractor/visitor accounts. */
export const passwordLogin = async ({ LOGINID, PASSWORD }) => {
  let authResponse;
  try {
    authResponse = await centralClient.post("/kiosk/self-service/password-login", { LOGINID, PASSWORD });
  } catch (error) {
    if (!error.response) {
      throw new BadRequestError("Password sign-in requires a connection to CMS. Use your RFID card while offline.");
    }
    if ([502, 503, 504].includes(error.response.status)) {
      throw new BadRequestError("Password sign-in requires a connection to CMS. Use your RFID card while offline.");
    }
    if (error.response.status === 403) throw new ForbiddenError(error.response.data?.MESSAGE || "Password sign-in is not available for this account type.");
    throw new UnauthorizedError(error.response.data?.MESSAGE || "Invalid login ID or password.");
  }

  const profile = authResponse.data?.DATA || authResponse.data;
  const typeCode = String(profile?.customer?.customerTypeCode || "").trim().toUpperCase();
  if (!profile?.customer?.customerId || !PASSWORD_LOGIN_TYPES.has(typeCode) || !profile.KIOSK_CUSTOMER_SESSION) {
    throw new ForbiddenError("Password sign-in is available only to contract employees and visitors.");
  }
  return createCustomerSession({ ...profile, isLiveOnline: true }, profile.KIOSK_CUSTOMER_SESSION);
};

let servicesCache = null;
const menuCache = new Map();

/**
 * Invalidates in-memory hot cache for next day services & menu
 */
export const invalidateMenuCache = () => {
  servicesCache = null;
  menuCache.clear();
  logger.debug("In-memory kiosk menu & services cache invalidated");
};

/**
 * Returns tomorrow's available meal services (cached in memory)
 */
export const getNextDayServices = () => {
  const tomorrow = getTomorrowIST();
  if (servicesCache && servicesCache.targetDate === tomorrow) {
    return servicesCache;
  }

  const rows = KioskRepository.getNextDaySlots(tomorrow);
  const result = {
    targetDate: tomorrow,
    services: rows.map((r) => ({
      serviceId: r.service_id,
      serviceName: r.service_name,
      startTime: r.start_time,
      endTime: r.end_time,
      totalItems: Number(r.total_items || 0),
    })),
  };

  servicesCache = result;
  return result;
};

/**
 * Returns tomorrow's menu grouped by service (cached in memory per customer type)
 */
export const getNextDayMenu = (opts = null) => {
  const {
    serviceId = null,
    ctypeCode = null,
    customerId = null,
  } = typeof opts === "object" && opts !== null ? opts : { serviceId: opts };

  let resolvedCtype = ctypeCode ? String(ctypeCode).trim().toUpperCase() : null;
  if (!resolvedCtype && customerId) {
    const cust = KioskRepository.findCustomerByIdentifier(customerId);
    if (cust?.ctype_code) {
      resolvedCtype = String(cust.ctype_code).trim().toUpperCase();
    }
  }

  const tomorrow = getTomorrowIST();
  const cacheKey = `${tomorrow}:${serviceId || "all"}:${resolvedCtype || "DEFAULT"}`;
  if (menuCache.has(cacheKey)) {
    return menuCache.get(cacheKey);
  }

  const items = KioskRepository.getNextDayMenuItems(tomorrow, serviceId, resolvedCtype);

  const serviceMap = new Map();
  for (const item of items) {
    if (!serviceMap.has(item.service_id)) {
      serviceMap.set(item.service_id, {
        serviceId: item.service_id,
        serviceName: item.service_name,
        startTime: item.start_time,
        endTime: item.end_time,
        serviceDate: tomorrow,
        items: [],
      });
    }

    serviceMap.get(item.service_id).items.push({
      dayMenuId: item.day_menu_id,
      daySlotId: item.day_slot_id,
      menuItemId: item.menu_item_id,
      itemName: item.item_name,
      rate: Number(item.rate || 0),
      isBase: Boolean(item.is_base),
      isSpecial: Boolean(item.is_special),
      maxQty: item.max_qty || 1,
      bookUntil: item.book_until,
    });
  }

  const result = {
    targetDate: tomorrow,
    services: Array.from(serviceMap.values()),
  };

  menuCache.set(cacheKey, result);
  return result;
};
