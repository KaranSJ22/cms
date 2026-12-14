import {
  addItemPrice as addItemPriceRepository,
  deactivateItemPrice as deactivateItemPriceRepository,
  getEffectiveItemPrice,
  getEffectiveItemPrices,
  getItemPriceHistory,
} from "./pricing.repository.js";
import {
  NotFoundError,
  DatabaseError,
  ConflictError,
} from "../../common/errors/appError.js";

/**
 * Creates a new effective-dated item price schedule for a menu item.
 * @param {number|string} menuItemId - Menu item ID.
 * @param {Object} priceData - Pricing payload (`EFFFROM`, `PRICES`).
 * @param {number|string} createdByUserId - Acting user ID.
 * @returns {Promise<Object>} Created item price header row.
 */
export const createItemPrice = async (menuItemId, priceData, createdByUserId) => {
  try {
    const created = await addItemPriceRepository({
      MENUITEMID: menuItemId,
      EFFFROM: priceData.EFFFROM,
      PRICEJSON: priceData.PRICES,
      CREATEDBY: createdByUserId,
    });

    if (!created?.ITEMPRICEID) {
      throw new DatabaseError("Item price creation failed");
    }

    return created;
  } catch (err) {
    if (
      err?.code === "ER_DUP_ENTRY" ||
      err?.message?.includes("UQ_ITEMPRICE") ||
      err?.message?.includes("A price band already exists for this menu item and effective date")
    ) {
      throw new ConflictError(
        "A price band already exists for this menu item and effective date"
      );
    }
    throw err;
  }
};

/**
 * Fetches and groups item price history schedules with nested customer-type price rows.
 * @param {number|string} menuItemId - Menu item ID.
 * @returns {Promise<Array<Object>>} Grouped price history schedules.
 */
export const fetchItemPriceHistory = async (menuItemId) => {
  const rows = await getItemPriceHistory(menuItemId);

  const historyMap = new Map();
  for (const row of rows) {
    if (!historyMap.has(row.ITEMPRICEID)) {
      historyMap.set(row.ITEMPRICEID, {
        ITEMPRICEID: row.ITEMPRICEID,
        MENUITEMID: row.MENUITEMID,
        MENUCODE: row.MENUCODE,
        ITEMNAME: row.ITEMNAME,
        EFFFROM: row.EFFFROM,
        STATUSID: row.STATUSID,
        STATUSCODE: row.STATUSCODE,
        CREATEDBY: row.CREATEDBY,
        CREATEDAT: row.CREATEDAT,
        PRICES: [],
      });
    }

    if (row.CTYPECODE) {
      historyMap.get(row.ITEMPRICEID).PRICES.push({
        ITMPRICDTID: row.ITMPRICDTID,
        ITEMPRICEDTID: row.ITEMPRICEDTID,
        CTYPECODE: row.CTYPECODE,
        CTYPENAME: row.CTYPENAME,
        PRICE: Number(row.PRICE),
      });
    }
  }

  return Array.from(historyMap.values());
};

/**
 * Fetches effective prices across all customer types for a menu item on a service date.
 * @param {number|string} menuItemId - Menu item ID.
 * @param {string} serviceDate - Target service date (`YYYY-MM-DD`).
 * @returns {Promise<Array<Object>>} Effective customer-type prices.
 */
export const fetchEffectiveItemPrices = async (menuItemId, serviceDate) =>
  getEffectiveItemPrices(menuItemId, serviceDate);

/**
 * Fetches the effective price for a menu item and customer type on a service date.
 * @param {number|string} menuItemId - Menu item ID.
 * @param {string} customerTypeCode - Customer type code.
 * @param {string} serviceDate - Target service date (`YYYY-MM-DD`).
 * @returns {Promise<Object>} Effective price detail record.
 */
export const fetchEffectiveItemPrice = async (
  menuItemId,
  customerTypeCode,
  serviceDate
) => {
  const price = await getEffectiveItemPrice(
    menuItemId,
    customerTypeCode,
    serviceDate
  );

  if (!price) {
    throw new NotFoundError("No effective price found for this customer type");
  }

  return price;
};

/**
 * Deactivates an item price schedule by ID.
 * @param {number|string} itemPriceId - Item price header ID.
 * @returns {Promise<Object>} Deactivated item price row.
 */
export const deactivateItemPrice = async (itemPriceId) => {
  const result = await deactivateItemPriceRepository(itemPriceId);

  if (!result?.ITEMPRICEID) {
    throw new DatabaseError("Item price deactivation failed");
  }

  return result;
};

