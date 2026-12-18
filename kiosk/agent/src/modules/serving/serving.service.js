import crypto from "crypto";
import { centralClient } from "../sync/sync.client.js";
import * as ServingRepository from "./serving.repository.js";
import { BadRequestError, NotFoundError, UnauthorizedError, AppError } from "../../common/errors/appError.js";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

import { requireConnectivityFailure } from "../sync/connectivity.js";

export async function changeStaffPassword(authorization, { CURRENT_PASSWORD, NEW_PASSWORD } = {}) {
  if (!/^Bearer \S+$/.test(authorization || "")) throw new UnauthorizedError("Sign in again.");
  if (!CURRENT_PASSWORD || !NEW_PASSWORD) throw new BadRequestError("Both passwords are required.");
  try {
    await centralClient.post("/auth/change-password", { CURRENT_PASSWORD, NEW_PASSWORD }, {
      headers: { Authorization: authorization },
      timeout: 8000,
    });
  } catch (err) {
    requireConnectivityFailure(err);
    if (err.response?.status === 400) throw new BadRequestError(err.response.data?.MESSAGE);
    throw new AppError("Connect to CMS to change your password. If the request timed out, sign in again.", 503);
  }
}

/**
 * 1. Staff Shift Login
 * Authenticates against central auth and validates assigned canteen staff roles
 */
export const staffLogin = async (loginId, password, rfidUid) => {
  const cleanId = (loginId || "").trim();
  const cleanPwd = password;
  const cleanRfid = (rfidUid || "").trim();

  if (!cleanId && !cleanRfid) {
    throw new BadRequestError("Staff Login ID or RFID badge scan is required");
  }

  try {
    const res = await centralClient.post(
      "/kiosk/counter/login",
      {
        loginId: cleanId || undefined,
        password: cleanPwd || undefined,
        rfidUid: cleanRfid || undefined,
      },
      { timeout: 3500 }
    );

    const data = res.data?.DATA || res.data;
    if (!data?.token || !data?.user) {
      throw new UnauthorizedError("Authentication failed: invalid server response");
    }

    return data;
  } catch (err) {
    requireConnectivityFailure(err);
    throw new AppError(err.response?.data?.MESSAGE || "Connect to CMS to sign in.", err.response?.status || 503);
  }
};

/**
 * 2. Resolve Active Booking for Serving Counter (Online-First with SQLite fallback)
 */
export const resolveServingBooking = async (
  identifier,
  canteenId,
  kioskId,
  daySlotId,
  staffToken = null
) => {
  const cleanId = (identifier || "").trim();
  if (!cleanId) {
    throw new BadRequestError("Identifier or card scan is required");
  }

  const effectiveCanteenId = canteenId ? Number(canteenId) : Number(env.CANTEEN_ID || 1);

  // 1. Direct Central Attempt (1.5s Intranet Timeout)
  try {
    const headers = staffToken
      ? { Authorization: staffToken.startsWith("Bearer ") ? staffToken : `Bearer ${staffToken}` }
      : {};
    const res = await centralClient.get(`/kiosk/counter/resolve/${encodeURIComponent(cleanId)}`, {
      params: {
        canteenId: effectiveCanteenId,
        kioskId: kioskId || env.KIOSK_ID || null,
        daySlotId: daySlotId || null,
      },
      headers,
      timeout: 1500,
    });

    const data = res.data?.DATA || res.data;
    if (data && data.HEADER) {
      return {
        ...data,
        isLiveOnline: true,
      };
    }
  } catch (err) {
    requireConnectivityFailure(err);
    logger.warn({ err: err.message }, "Central resolve timed out or failed; falling back to SQLite");
  }

  // 2. Offline Fallback: Local SQLite cached_today_bookings
  const header = ServingRepository.findTodayBookingByIdentifier(cleanId, effectiveCanteenId, daySlotId);
  if (!header) {
    throw new NotFoundError(
      `No active booking found for "${cleanId}" in today's local canteen manifest.`
    );
  }

  const items = ServingRepository.getBookingLineItems(header.book_id);

  return {
    HEADER: {
      BOOKID: header.book_id,
      BOOKNO: header.book_no,
      CUSTOMERID: header.customer_id,
      LOGINID: header.login_id,
      CUSTOMERNAME: header.disp_name,
      CTYPECODE: header.ctype_code,
      SERVNAME: header.slot_name,
      CANTEENNAME: `Canteen ${effectiveCanteenId}`,
      STATUSCODE: header.status_code,
      SERVEDBY: header.served_by,
      SERVEDON: header.served_on,
      TOTALAMOUNT: header.total_amount,
      ISINWINDOW: 1,
    },
    ITEMS: items,
    isLiveOnline: false,
  };
};

/**
 * 3. Mark Booking as Served (Online-First with Outbox fallback)
 */
export const serveBooking = async (bookingId, kioskId, staffToken, staffUserId, selection = {}) => {
  const cleanBookId = Number(bookingId);
  const effectiveKioskId = kioskId ? Number(kioskId) : Number(env.KIOSK_ID || 1);

  // 1. Direct Central Call
  try {
    const res = await centralClient.post(
      "/kiosk/counter/serve",
      { bookingId: cleanBookId, kioskId: effectiveKioskId },
      {
        headers: staffToken ? { Authorization: staffToken.startsWith("Bearer ") ? staffToken : `Bearer ${staffToken}` } : {},
        timeout: 2000,
      }
    );

    // Update local SQLite cache if record exists
    ServingRepository.markBookingServedLocally(cleanBookId, staffUserId || 1);

    return {
      ...(res.data?.DATA || res.data || {}),
      isLiveOnline: true,
    };
  } catch (err) {
    requireConnectivityFailure(err);
    logger.warn({ err: err.message }, "Central serve failed; queuing to offline serving outbox");

    // 2. Offline Fallback
    ServingRepository.saveOfflineServe(cleanBookId, effectiveKioskId, staffUserId, selection);

    return {
      bookId: cleanBookId,
      statusCode: "SRV",
      statusText: "Served (Saved Locally)",
      isLiveOnline: false,
    };
  }
};

/**
 * 4. Cancel Booking at Counter with Automatic Refund
 */
export const cancelCounterBooking = async (bookingId, cancelReason, staffToken, staffUserId) => {
  const cleanBookId = Number(bookingId);
  const reason = cancelReason || `Cancelled at Serving Counter by Staff [User #${staffUserId || 1}]`;

  try {
    const res = await centralClient.post(
      "/kiosk/counter/cancel",
      { bookingId: cleanBookId, cancelReason: reason },
      {
        headers: staffToken ? { Authorization: staffToken.startsWith("Bearer ") ? staffToken : `Bearer ${staffToken}` } : {},
        timeout: 2500,
      }
    );

    // Update local SQLite
    ServingRepository.markBookingCancelledLocally(cleanBookId);

    return {
      ...(res.data?.DATA || res.data || {}),
      message: res.data?.MESSAGE || "Booking cancelled and refunded successfully",
    };
  } catch (err) {
    requireConnectivityFailure(err);

    logger.warn({ err: err.message, bookingId: cleanBookId }, "Central counter cancel failed or offline; falling back to SQLite Outbox");

    // Offline Fallback: Mark cancelled and refund wallet locally in SQLite
    ServingRepository.saveOfflineCancellation(cleanBookId, staffUserId, reason, env.KIOSK_CODE);

    return {
      bookingId: cleanBookId,
      cancelled: true,
      isOfflineRecord: true,
      message: "Order cancelled offline and local refund processed. Will synchronize with central server automatically.",
    };
  }
};

/**
 * 5. Lookup Walk-in Customer (for On-Spot Surplus Food)
 */
export const lookupWalkinCustomer = async (queryStr, staffToken) => {
  const clean = (queryStr || "").trim();
  if (!clean) {
    throw new BadRequestError("Customer code or card scan is required");
  }

  // 1. Central Lookup
  try {
    const headers = staffToken ? { Authorization: staffToken.startsWith("Bearer ") ? staffToken : `Bearer ${staffToken}` } : {};
    let customer = null;

    try {
      const empRes = await centralClient.get("/walkin/employee-lookup", {
        params: { query: clean },
        headers,
        timeout: 2000,
      });
      customer = empRes.data?.DATA || empRes.data;
    } catch (err) {
      if (err.response?.status !== 404) {
        requireConnectivityFailure(err);
      }
    }

    if (!customer) {
      try {
        const visRes = await centralClient.get("/walkin/visitor-lookup", {
          params: { query: clean },
          headers,
          timeout: 2000,
        });
        customer = visRes.data?.DATA || visRes.data;
      } catch (err) {
        requireConnectivityFailure(err);
      }
    }

    if (customer) {
      const single = Array.isArray(customer) ? customer[0] : customer;
      if (single) {
        return {
          customerId: single.CUSTOMERID || single.customerId,
          dispName: single.DISPNAME || single.dispName || single.VISNAME || "Customer",
          loginId: single.LOGINID || single.EMPCODE || single.loginId || clean,
          ctypeCode: single.CTYPECODE || single.ctypeCode || "PRM",
          ctypeName: single.CTYPENAME || single.ctypeName || "Employee",
          walletId: single.WALLETID || single.walletId || null,
          walletBalance: Number(single.WALLETBALANCE || single.walletBalance || 0),
          isLiveOnline: true,
        };
      }
    }
  } catch (err) {
    requireConnectivityFailure(err);
    logger.warn({ err: err.message }, "Central walkin customer lookup failed; falling back to local SQLite");
  }

  // 2. Offline Fallback
  const cust = ServingRepository.findWalkinCustomerProfile(clean);
  if (!cust) {
    throw new NotFoundError(`Customer "${clean}" not found`);
  }

  if (["CNT", "CONT", "CONTEMP", "CONTRACT"].includes(cust.ctype_code)) {
    const elig = ServingRepository.findCachedEligibility(cust.customer_id);
    if (elig?.valid_until) {
      const now = new Date(Date.now() + 330 * 60000).toISOString();
      const instant = now.slice(0, 10).replaceAll("-", "") + now.slice(11, 19);
      if (instant > elig.valid_until) {
        throw new BadRequestError("Contract expired");
      }
    }
  }

  return {
    customerId: cust.customer_id,
    dispName: cust.disp_name,
    loginId: cust.login_id,
    ctypeCode: cust.ctype_code,
    ctypeName: cust.ctype_name || "Employee",
    walletBalance: Number(cust.wallet_balance || 0),
    isLiveOnline: false,
  };
};

/**
 * 6. Get Today's Active Slot Menu with Tiered Prices
 */
export const getWalkinMenu = async (canteenId, ctypeCode = "PRM", staffToken) => {
  const effectiveCanteenId = canteenId ? Number(canteenId) : Number(env.CANTEEN_ID || 1);

  try {
    const res = await centralClient.get("/walkin/active-menu", {
      params: { canteenId: effectiveCanteenId, ctypeCode },
      headers: staffToken ? { Authorization: staffToken.startsWith("Bearer ") ? staffToken : `Bearer ${staffToken}` } : {},
      timeout: 2000,
    });

    const items = res.data?.DATA || res.data || [];
    return items.map((it) => ({
      dayMenuId: it.DAYMENUID || it.dayMenuId,
      daySlotId: it.DAYSLOTID || it.daySlotId,
      serviceId: it.SERVICEID || it.serviceId,
      serviceName: it.SERVNAME || it.serviceName || "Meal",
      menuItemId: it.MENUITEMID || it.menuItemId,
      itemName: it.ITEMNAME || it.itemName,
      shortName: it.SHORTNAME || it.shortName,
      price: Number(it.PRICE || it.price || 0),
      isBase: Boolean(it.ISBASE || it.isBase),
      isSpecial: Boolean(it.ISSPECIAL || it.isSpecial),
    }));
  } catch (err) {
    requireConnectivityFailure(err);
    logger.warn({ err: err.message }, "Central walkin menu failed; falling back to local SQLite");

    // Local fallback from cached_menu_items
    const rows = ServingRepository.getWalkinSlotMenuItems(effectiveCanteenId, ctypeCode);

    return rows.map((it) => ({
      dayMenuId: it.day_menu_id,
      daySlotId: it.day_slot_id,
      serviceId: it.service_id,
      serviceName: it.service_name,
      menuItemId: it.menu_item_id,
      itemName: it.item_name,
      price: Number(it.price),
      isBase: Boolean(it.is_base),
      isSpecial: Boolean(it.is_special),
    }));
  }
};

/**
 * 7. Serve On-Spot Surplus Food (Walk-In)
 */
export const serveWalkinOrder = async (payload, staffToken, staffUserId) => {
  const { customerId, canteenId, serviceId, items } = payload;

  if (!customerId || !serviceId || !items || !items.length) {
    throw new BadRequestError("Customer, Meal Service, and at least 1 food item are required");
  }

  const effectiveCanteenId = canteenId ? Number(canteenId) : Number(env.CANTEEN_ID || 1);

  const eventUuid = crypto.randomUUID();
  try {
    const res = await centralClient.post(
      "/walkin/serve",
      {
        offlineUuid: eventUuid,
        customerId: Number(customerId),
        canteenId: effectiveCanteenId,
        serviceId: Number(serviceId),
        items: items.map((i) => ({
          dayMenuId: Number(i.dayMenuId),
          qty: Number(i.qty || 1),
        })),
      },
      {
        headers: staffToken ? { Authorization: staffToken.startsWith("Bearer ") ? staffToken : `Bearer ${staffToken}` } : {},
        timeout: 3000,
      }
    );

    return {
      ...(res.data?.DATA || res.data || {}),
      isLiveOnline: true,
    };
  } catch (err) {
    requireConnectivityFailure(err);
    logger.warn({ err: err.message }, "Central walkin serve failed; saving to local outbox");

    // 2. Offline Fallback
    const offlineBookNo = `WI-OFF-${Date.now().toString().slice(-4)}`;

    ServingRepository.saveOfflineWalkin(eventUuid, {
      offlineUuid: eventUuid,
      customerId: Number(customerId),
      canteenId: effectiveCanteenId,
      serviceId: Number(serviceId),
      items,
      staffUserId: staffUserId || 1,
      createdOn: new Date().toISOString(),
    });

    return {
      bookingId: eventUuid,
      bookNo: offlineBookNo,
      statusCode: "SRV",
      statusText: "Served On-Spot (Offline)",
      isLiveOnline: false,
    };
  }
};

/**
 * 8. Active Canteens & Today Slots Discovery
 */
export const getActiveCanteens = async () => {
  try {
    const res = await centralClient.get("/kiosk/canteens", { timeout: 2000 });
    return res.data?.DATA || res.data || [];
  } catch {
    return [
      { CANTEENID: 1, CANTEENNAME: "Canteen A", CANTEENCODE: "CNTA" },
      { CANTEENID: 2, CANTEENNAME: "Canteen B", CANTEENCODE: "CNTB" },
    ];
  }
};

export const getTodaySlots = async (canteenId) => {
  try {
    const res = await centralClient.get("/kiosk/today-slots", {
      params: { canteenId: canteenId || 1 },
      timeout: 2000,
    });
    return res.data?.DATA || res.data || [];
  } catch {
    return [];
  }
};

