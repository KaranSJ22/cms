import {
  createMenu as createMenuRepository,
  updateMenu as updateMenuRepository,
  getMenus,
  getMenuById,
  checkPriceReadiness as checkPriceReadinessRepo,
} from "./menu.repository.js";
import { addItemPrice as addItemPriceRepository } from "../pricing/pricing.repository.js";
import { withTransaction } from "../../db/connection.js";
import { BadRequestError, NotFoundError, DatabaseError } from "../../common/errors/appError.js";
import { getTodayIST } from "../../utils/dateTime.js";

/**
 * Fetches menu items filtered by optional special flag and status.
 * @param {number|string|null} [isSpecial=null] - Optional special-item filter.
 * @param {string|number|null} [status=null] - Optional status filter.
 * @returns {Promise<Array<Object>>} List of menu item records.
 */
export const fetchMenus = async (isSpecial = null, status = null) => {
  return await getMenus(isSpecial, status);
};

/**
 * Fetches a single menu item by ID.
 * @param {number|string} MENUITEMID - Menu item ID.
 * @returns {Promise<Object>} Menu item record.
 */
export const fetchMenu = async (MENUITEMID) => {
  const menu = await getMenuById(MENUITEMID);

  if (!menu) {
    throw new NotFoundError("Menu item not found");
  }

  return menu;
};

/**
 * Creates a menu item and requires initial customer-type pricing.
 * @param {Object} menuData - Menu creation payload with required initial `PRICING` block.
 * @param {number|string} createdByUserId - Acting creator user ID.
 * @returns {Promise<Object>} Newly created menu item record.
 */
export const createMenu = async (menuData, createdByUserId) => {
  const requiredPriceCodes = ["PRM", "CNT", "OCE", "VIS", "OFF"];
  const prices = menuData.PRICING?.PRICES;
  if (
    !Array.isArray(prices) ||
    prices.length !== requiredPriceCodes.length ||
    new Set(prices.map((price) => price?.CTYPECODE)).size !== requiredPriceCodes.length ||
    requiredPriceCodes.some((code) => !prices.some((price) => price?.CTYPECODE === code))
  ) {
    throw new BadRequestError("Provide exactly one initial price for PRM, CNT, OCE, VIS and OFF");
  }

  const effFrom = menuData.PRICING.EFFFROM || getTodayIST();
  const created = await withTransaction(async (executor) => {
    const menu = await createMenuRepository({
      MENUCODE: menuData.MENUCODE,
      SHORTNAME: menuData.SHORTNAME,
      ITEMNAME: menuData.ITEMNAME,
      ITEMDESCR: menuData.DESCR || menuData.ITEMDESCR || null,
      ISSPECIAL: menuData.ISSPECIAL ?? 0,
      SERVICEID: menuData.SERVICEID ?? menuData.serviceId ?? null,
      OFFSER: menuData.ISOFFSER !== undefined ? menuData.ISOFFSER : (menuData.OFFSER ?? 0),
      CREATEDBY: createdByUserId,
      executor,
    });

    if (!menu?.MENUITEMID) {
      throw new DatabaseError("Menu item creation failed");
    }

    const priceBand = await addItemPriceRepository({
      MENUITEMID: menu.MENUITEMID,
      EFFFROM: effFrom,
      PRICEJSON: prices,
      CREATEDBY: createdByUserId,
      executor,
    });
    if (!priceBand?.ITEMPRICEID) {
      throw new DatabaseError("Initial menu item pricing failed");
    }

    return menu;
  });

  return await getMenuById(created.MENUITEMID);
};

/**
 * Updates an existing menu item and returns the refreshed record.
 * @param {number|string} MENUITEMID - Menu item ID.
 * @param {Object} menuData - Menu update payload.
 * @param {number|string} changedByUserId - Acting user ID.
 * @returns {Promise<Object>} Updated menu item record.
 */
export const updateMenu = async (MENUITEMID, menuData, changedByUserId) => {
  const offserVal = menuData.ISOFFSER !== undefined ? menuData.ISOFFSER : (menuData.OFFSER !== undefined ? menuData.OFFSER : null);
  await updateMenuRepository({
    MENUITEMID,
    SHORTNAME: menuData.SHORTNAME,
    ITEMNAME: menuData.ITEMNAME,
    ITEMDESCR: menuData.DESCR || menuData.ITEMDESCR || null,
    ISSPECIAL: menuData.ISSPECIAL ?? 0,
    SERVICEID: menuData.SERVICEID !== undefined ? menuData.SERVICEID : (menuData.serviceId !== undefined ? menuData.serviceId : null),
    OFFSER: offserVal,
    STATUS: menuData.STATUS || 'ACT',
    CHANGEDBY: changedByUserId,
    CHGREASON: menuData.CHGREASON || null,
  });

  return await getMenuById(MENUITEMID);
};


/**
 * Checks whether a menu item has valid pricing for a given service date.
 * @param {number|string} MENUITEMID - Menu item ID.
 * @param {string} SERVICEDATE - Target service date (`YYYY-MM-DD`).
 * @returns {Promise<{isReady: boolean}>} Price readiness result.
 */
export const checkPriceReadiness = async (MENUITEMID, SERVICEDATE) => {
  return await checkPriceReadinessRepo(MENUITEMID, SERVICEDATE);
};
