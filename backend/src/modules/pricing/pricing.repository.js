import { callSP } from "../../db/connection.js";

/**
 * Adds a menu item pricing schedule across customer types using stored procedure `CMSADDITEMPRICE`.
 * @param {Object} params - Pricing creation payload.
 * @param {number|string} params.MENUITEMID - Menu item ID.
 * @param {string} params.EFFFROM - Effective-from date (`YYYY-MM-DD`).
 * @param {Array<Object>} params.PRICEJSON - Customer-type price entries serialized to JSON.
 * @param {number|string} params.CREATEDBY - Acting user ID.
 * @returns {Promise<Object|null>} Created price header row containing `ITEMPRICEID` (`firstRow`).
 */
export const addItemPrice = async ({
  MENUITEMID,
  EFFFROM,
  PRICEJSON,
  CREATEDBY,
  executor = null,
}) => {
  const { firstRow } = await callSP("CMSADDITEMPRICE", [
    MENUITEMID,
    EFFFROM,
    JSON.stringify(PRICEJSON),
    CREATEDBY,
  ], executor);

  return firstRow;
};

/**
 * Retrieves full pricing history rows for a menu item using stored procedure `CMSGETITEMPRICEHISTORY`.
 * @param {number|string} MENUITEMID - Menu item ID.
 * @returns {Promise<Array<Object>>} Flat price history rows (`firstSet`).
 */
export const getItemPriceHistory = async (MENUITEMID) => {
  const { firstSet } = await callSP("CMSGETITEMPRICEHISTORY", [
    Number(MENUITEMID),
  ]);

  return firstSet;
};

/**
 * Retrieves effective prices across all customer types for a menu item on a service date using stored procedure `CMSGETITEMPRICE`.
 * @param {number|string} MENUITEMID - Menu item ID.
 * @param {string} SERVICEDATE - Target service date (`YYYY-MM-DD`).
 * @returns {Promise<Array<Object>>} Effective customer-type price rows (`firstSet`).
 */
export const getEffectiveItemPrices = async (MENUITEMID, SERVICEDATE) => {
  const { firstSet } = await callSP("CMSGETITEMPRICE", [
    MENUITEMID,
    SERVICEDATE,
  ]);

  return firstSet;
};

/**
 * Retrieves the effective price for a specific menu item and customer type on a service date using stored procedure `CMSGETITEMPRICEDT`.
 * @param {number|string} MENUITEMID - Menu item ID.
 * @param {string} CTYPECODE - Customer type code.
 * @param {string} SERVICEDATE - Target service date (`YYYY-MM-DD`).
 * @returns {Promise<Object|null>} Effective price detail row (`firstRow`).
 */
export const getEffectiveItemPrice = async (
  MENUITEMID,
  CTYPECODE,
  SERVICEDATE
) => {
  const { firstRow } = await callSP("CMSGETITEMPRICEDT", [
    MENUITEMID,
    CTYPECODE,
    SERVICEDATE,
  ]);

  return firstRow;
};

/**
 * Deactivates an item price schedule using stored procedure `CMSDEACTITEMPRICE`.
 * @param {number|string} ITEMPRICEID - Item price header ID.
 * @returns {Promise<Object|null>} Deactivated item price row containing `ITEMPRICEID` (`firstRow`).
 */
export const deactivateItemPrice = async (ITEMPRICEID) => {
  const { firstRow } = await callSP("CMSDEACTITEMPRICE", [ITEMPRICEID]);
  return firstRow;
};
