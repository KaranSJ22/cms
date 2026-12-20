import { callSP } from "../../db/connection.js";

/**
 * Lists menu items with optional special/status filters using stored procedure `CMSLISTMENUITEM`.
 * @param {number|null} [ISSPECIAL=null] - Optional special-item flag filter.
 * @param {string|number|null} [STATUS=null] - Optional status filter.
 * @returns {Promise<Array<Object>>} Menu item rows (`firstSet`).
 */
export const getMenus = async (ISSPECIAL = null, STATUS = null) => {
  const { firstSet } = await callSP("CMSLISTMENUITEM", [ISSPECIAL, STATUS]);
  return firstSet;
};

/**
 * Retrieves a menu item by ID using stored procedure `CMSGETMENUITEM`.
 * @param {number|string} MENUITEMID - Menu item ID.
 * @returns {Promise<Object|null>} Menu item record (`firstRow`).
 */
export const getMenuById = async (MENUITEMID) => {
  const { firstRow } = await callSP("CMSGETMENUITEM", [MENUITEMID]);
  return firstRow;
};

/**
 * Creates a menu item using stored procedure `CMSADDMENUITEM`.
 * @param {Object} params - Menu item creation payload.
 * @param {string} [params.MENUCODE] - Optional menu code (not forwarded to `CMSADDMENUITEM`).
 * @param {string} params.SHORTNAME - Short display name.
 * @param {string} params.ITEMNAME - Full item name.
 * @param {string|null} [params.ITEMDESCR=null] - Optional item description.
 * @param {number} [params.ISSPECIAL=0] - Special item flag (`0` or `1`).
 * @param {number|string|null} [params.SERVICEID=null] - Optional default service ID.
 * @param {number} [params.OFFSER=0] - Official service eligibility flag (`0` or `1`).
 * @param {number|string} params.CREATEDBY - Creator user ID.
 * @returns {Promise<Object|null>} Created menu item row containing `MENUITEMID` (`firstRow`).
 */
export const createMenu = async ({
  MENUCODE,
  SHORTNAME,
  ITEMNAME,
  ITEMDESCR = null,
  ISSPECIAL = 0,
  SERVICEID = null,
  OFFSER = 0,
  CREATEDBY,
  executor = null,
}) => {
  const { firstRow } = await callSP("CMSADDMENUITEM", [
    SHORTNAME,
    ITEMNAME,
    ITEMDESCR,
    ISSPECIAL,
    SERVICEID,
    OFFSER,
    CREATEDBY,
  ], executor);

  return firstRow;
};

/**
 * Deactivates a newly created menu item when its initial pricing could not be saved.
 * Uses stored procedure `CMSDEACTMENUITEM` so the item is not left active without prices.
 */
export const deactivateMenuItem = async ({ MENUITEMID, CHANGEDBY, CHGREASON }) => {
  await callSP("CMSDEACTMENUITEM", [
    Number(MENUITEMID),
    Number(CHANGEDBY),
    CHGREASON,
  ]);
  return true;
};

/**
 * Updates an existing menu item using stored procedure `CMSUPDMENUITEM`.
 * @param {Object} params - Menu item update payload.
 * @param {number|string} params.MENUITEMID - Menu item ID.
 * @param {string} params.SHORTNAME - Short display name.
 * @param {string} params.ITEMNAME - Full item name.
 * @param {string|null} [params.ITEMDESCR=null] - Optional item description.
 * @param {number} [params.ISSPECIAL=0] - Special item flag (`0` or `1`).
 * @param {number|string|null} [params.SERVICEID=null] - Optional default service ID.
 * @param {number|null} [params.OFFSER=null] - Official service eligibility flag.
 * @param {string|number} params.STATUS - Target status code/ID.
 * @param {number|string} params.CHANGEDBY - Acting user ID.
 * @param {string|null} [params.CHGREASON=null] - Optional change reason.
 * @returns {Promise<boolean>} True once the procedure completes.
 */
export const updateMenu = async ({
  MENUITEMID,
  SHORTNAME,
  ITEMNAME,
  ITEMDESCR = null,
  ISSPECIAL = 0,
  SERVICEID = null,
  OFFSER = null,
  STATUS,
  CHANGEDBY,
  CHGREASON = null,
}) => {
  await callSP("CMSUPDMENUITEM", [
    MENUITEMID,
    SHORTNAME,
    ITEMNAME,
    ITEMDESCR,
    ISSPECIAL,
    SERVICEID,
    OFFSER,
    STATUS,
    CHANGEDBY,
    CHGREASON,
  ]);

  return true;
};

/**
 * Validates whether a menu item has effective pricing configured for a service date using stored procedure `CMSCHECKITEMPRICEREADINESS`.
 * @param {number|string} MENUITEMID - Menu item ID.
 * @param {string} SERVICEDATE - Target service date (`YYYY-MM-DD`).
 * @returns {Promise<{isReady: boolean}>} `{ isReady: true }` if pricing is valid; throws SQL error otherwise.
 */
export const checkPriceReadiness = async (MENUITEMID, SERVICEDATE) => {
  // If it doesn't throw an error, it is ready.
  // The procedure raises a custom SQL error if it is not ready.
  await callSP("CMSCHECKITEMPRICEREADINESS", [MENUITEMID, SERVICEDATE]);
  return { isReady: true };
};
