import { callSP, withConnection } from "../../db/connection.js";

/**
 * Searches employee (Permanent, Contract, OCE) by code, login ID, or RFID card via SP `CMSWALKINLOOKUPEMP`.
 * @param {string} queryStr - Employee code, login ID, or RFID key value.
 * @returns {Promise<Object|null>} Matching employee record from firstRow, or null if blank or not found.
 */
export const employeeLookup = async (queryStr) => {
  const cleanQuery = (queryStr || "").trim();
  if (!cleanQuery) return null;

  const { firstRow } = await callSP("CMSWALKINLOOKUPEMP", [cleanQuery]);
  return firstRow;
};

/**
 * Searches visitors by mobile number, visitor name, or visitor RFID via SP `CMSWALKINLOOKUPVISITOR`.
 * @param {string} queryStr - Visitor mobile number, name, or RFID key value.
 * @returns {Promise<Array<Object>>} Matching visitor records from firstSet (empty array if query is blank).
 */
export const visitorLookup = async (queryStr) => {
  const cleanQuery = (queryStr || "").trim();
  if (!cleanQuery) return [];

  const { firstSet } = await callSP("CMSWALKINLOOKUPVISITOR", [cleanQuery]);
  return firstSet;
};

/**
 * Atomically onboards a walk-in visitor with Customer, Visitor profile, ₹0.00 Wallet, and optional RFID pass via SP `CMSWALKINREGISTERVISITOR`.
 * @param {Object} visitorData - Visitor registration details.
 * @param {string} visitorData.VISNAME - Visitor full name.
 * @param {string} visitorData.VISMOBILE - Visitor mobile number.
 * @param {string|null} [visitorData.VISORG=null] - Visitor organization name.
 * @param {string|null} [visitorData.VISPURPOSE=null] - Purpose of visit.
 * @param {string|null} [visitorData.KEYVALUE=null] - Optional RFID card/pass key value.
 * @param {number} staffUserId - Authenticated canteen staff user ID performing registration.
 * @returns {Promise<Object|null>} Newly created visitor and wallet summary from firstRow.
 */
export const registerVisitor = async (
  { VISNAME, VISMOBILE, VISORG = null, VISPURPOSE = null, KEYVALUE = null },
  staffUserId
) => {
  const { firstRow } = await callSP("CMSWALKINREGISTERVISITOR", [
    (VISNAME || "").trim(),
    (VISMOBILE || "").trim(),
    VISORG ? VISORG.trim() : null,
    VISPURPOSE ? VISPURPOSE.trim() : null,
    KEYVALUE && KEYVALUE.trim() ? KEYVALUE.trim() : null,
    staffUserId,
  ]);
  return firstRow;
};

/**
 * Fetches today's active menu items with customer-type-specific pricing for the walk-in counter via SP `CMSWALKINGETACTIVEMENU`.
 * @param {number|string} canteenId - Canteen identifier.
 * @param {string} [ctypeCode="PRM"] - Customer type code used to resolve item rates.
 * @returns {Promise<Array<Object>>} Active menu items from firstSet.
 */
export const getActiveMenu = async (canteenId, ctypeCode = "PRM") => {
  const { firstSet } = await callSP("CMSWALKINGETACTIVEMENU", [
    parseInt(canteenId, 10),
    ctypeCode || "PRM",
  ]);
  return firstSet;
};

/**
 * Executes direct atomic walk-in serving, item pricing, wallet payment (if contract/visitor),
 * booking counter increment, booking header, items, wallet transaction, and immutable history via SP `CMSWALKINSERVE`.
 * @param {Object} orderData - Walk-in order payload.
 * @param {number|string} orderData.customerId - Customer identifier.
 * @param {number|string} orderData.canteenId - Canteen identifier.
 * @param {number|string} orderData.serviceId - Meal service identifier.
 * @param {Array<Object>} orderData.items - Ordered menu item entries.
 * @param {number} staffUserId - Authenticated canteen staff user ID serving the order.
 * @returns {Promise<Object>} Served booking summary normalized from `CMSWALKINSERVE` (header) and `CMSGETBOOKITEMS` (line items).
 */
export const serveWalkin = async (
  { customerId, canteenId, serviceId, items, offlineUuid },
  staffUserId
) => {
  return withConnection(async (conn) => {
    const { firstRow: header } = await conn.callSP("CMSWALKINSERVE", [
      parseInt(customerId, 10),
      parseInt(canteenId, 10),
      parseInt(serviceId, 10),
      JSON.stringify(items || []),
      staffUserId,
      ...(offlineUuid ? [offlineUuid] : []),
    ]);

    if (!header) {
      throw new Error("Failed to serve walk-in booking");
    }

    const { firstSet: itemsList } = await conn.callSP("CMSGETBOOKITEMS", [header.BOOKINGID]);

    return {
      bookingId: header.BOOKINGID,
      bookNo: header.BOOKNO,
      statusCode: header.STATUSCODE,
      statusText: header.STATUSTEXT,
      customer: {
        customerId: header.CUSTOMERID,
        dispName: header.DISPNAME,
        ctypeCode: header.CTYPECODE,
      },
      totalQty: Number(header.TOTALQTY),
      totalAmount: Number(header.TOTALAMOUNT),
      walletBalance: header.WALLETBALANCE !== null ? Number(header.WALLETBALANCE) : null,
      items: (itemsList || []).map((i) => ({
        dayMenuId: i.dayMenuId ?? i.DAYMENUID,
        menuItemId: i.menuItemId ?? i.MENUITEMID,
        itemName: i.itemName ?? i.ITEMNAME,
        qty: Number(i.qty ?? i.QTY),
        rate: Number(i.rate ?? i.RATE),
        amount: Number(i.amount ?? i.AMOUNT),
      })),
    };
  });
};
