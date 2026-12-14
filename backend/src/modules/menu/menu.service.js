import {
  createMenu as createMenuRepository,
  updateMenu as updateMenuRepository,
  getMenus,
  getMenuById,
  checkPriceReadiness as checkPriceReadinessRepo,
} from "./menu.repository.js";
import { addItemPrice as addItemPriceRepository } from "../pricing/pricing.repository.js";
import { NotFoundError, DatabaseError } from "../../common/errors/appError.js";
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
 * Creates a menu item and optionally attaches initial customer-type pricing.
 * @param {Object} menuData - Menu creation payload and optional `PRICING` block.
 * @param {number|string} createdByUserId - Acting creator user ID.
 * @returns {Promise<Object>} Newly created menu item record.
 */
export const createMenu = async (menuData, createdByUserId) => {
  const created = await createMenuRepository({
    MENUCODE: menuData.MENUCODE,
    SHORTNAME: menuData.SHORTNAME,
    ITEMNAME: menuData.ITEMNAME,
    ITEMDESCR: menuData.DESCR || menuData.ITEMDESCR || null,
    ISSPECIAL: menuData.ISSPECIAL ?? 0,
    SERVICEID: menuData.SERVICEID ?? menuData.serviceId ?? null,
    OFFSER: menuData.ISOFFSER !== undefined ? menuData.ISOFFSER : (menuData.OFFSER ?? 0),
    CREATEDBY: createdByUserId,
  });

  if (!created?.MENUITEMID) {
    throw new DatabaseError("Menu item creation failed");
  }


  // Handle optional initial pricing if provided
  if (
    menuData.PRICING &&
    Array.isArray(menuData.PRICING.PRICES) &&
    menuData.PRICING.PRICES.length > 0
  ) {
    const effFrom =
      menuData.PRICING.EFFFROM || getTodayIST();
    await addItemPriceRepository({
      MENUITEMID: created.MENUITEMID,
      EFFFROM: effFrom,
      PRICEJSON: menuData.PRICING.PRICES,
      CREATEDBY: createdByUserId,
    });
  }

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
