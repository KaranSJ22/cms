import { callSP, withConnection } from "../../db/connection.js";

/**
 * Creates a menu template header using stored procedure `CMSADDMENUTPL`.
 * @param {Object} params - Template creation payload.
 * @param {number|string} params.PCANTEENID - Canteen ID.
 * @param {number|string} params.PSERVICEID - Meal service ID.
 * @param {string} params.PTPLNAME - Template name.
 * @param {number|string} params.PWEEKDAY - Weekday number/code.
 * @param {number|string} params.PCREATEDBY - Creator user ID.
 * @returns {Promise<Object|null>} Created template header row (`firstRow`).
 */
export const addMenuTemplate = async ({
  PCANTEENID,
  PSERVICEID,
  PTPLNAME,
  PWEEKDAY,
  PCREATEDBY,
}) => {
  const { firstRow } = await callSP("CMSADDMENUTPL", [
    PCANTEENID,
    PSERVICEID,
    PTPLNAME,
    PWEEKDAY,
    PCREATEDBY,
  ]);
  return firstRow;
};

/**
 * Updates a menu template header using stored procedure `CMSUPDMENUTPL`.
 * @param {Object} params - Template update payload.
 * @param {number|string} params.PMENUTPLID - Menu template ID.
 * @param {string} params.PTPLNAME - Updated template name.
 * @param {number|string} params.PWEEKDAY - Updated weekday number/code.
 * @param {string} params.PSTATUSCODE - Target status code.
 * @returns {Promise<Object|null>} Updated template header row (`firstRow`).
 */
export const updateMenuTemplate = async ({
  PMENUTPLID,
  PTPLNAME,
  PWEEKDAY,
  PSTATUSCODE,
}) => {
  const { firstRow } = await callSP("CMSUPDMENUTPL", [
    PMENUTPLID,
    PTPLNAME,
    PWEEKDAY,
    PSTATUSCODE,
  ]);
  return firstRow;
};

/**
 * Retrieves a menu template header and its detail items using stored procedure `CMSGETMENUTPL`.
 * @param {number|string} PMENUTPLID - Menu template ID.
 * @returns {Promise<{HEADER: Object|null, ITEMS: Array<Object>}>} Template header (`CMSGETMENUTPL`) and detail items (`CMSLISTMENUTPLDT`).
 */
export const getMenuTemplate = async (PMENUTPLID) => {
  return withConnection(async (conn) => {
    const { firstRow: HEADER } = await conn.callSP("CMSGETMENUTPL", [PMENUTPLID]);
    const { firstSet: ITEMS } = HEADER
      ? await conn.callSP("CMSLISTMENUTPLDT", [PMENUTPLID])
      : { firstSet: [] };
    return {
      HEADER: HEADER || null,
      ITEMS: ITEMS || [],
    };
  });
};

/**
 * Lists menu templates with optional canteen and service filters using stored procedure `CMSLISTMENUTPL`.
 * @param {Object} params - Filter parameters.
 * @param {number|string|null} [params.PCANTEENID=null] - Optional canteen ID filter.
 * @param {number|string|null} [params.PSERVICEID=null] - Optional meal service ID filter.
 * @returns {Promise<Array<Object>>} Menu template rows (`firstSet`).
 */
export const listMenuTemplates = async ({ PCANTEENID = null, PSERVICEID = null }) => {
  const { firstSet } = await callSP("CMSLISTMENUTPL", [PCANTEENID, PSERVICEID]);
  return firstSet;
};

/**
 * Deactivates a menu template using stored procedure `CMSDEACTMENUTPL`.
 * @param {number|string} PMENUTPLID - Menu template ID.
 * @returns {Promise<Object|null>} Deactivation result row (`firstRow`).
 */
export const deactivateMenuTemplate = async (PMENUTPLID) => {
  const { firstRow } = await callSP("CMSDEACTMENUTPL", [PMENUTPLID]);
  return firstRow;
};

/**
 * Adds a menu item detail line to a template using stored procedure `CMSADDMENUTPLDT`.
 * @param {Object} params - Template detail creation payload.
 * @param {number|string} params.PMENUTPLID - Menu template ID.
 * @param {number|string} params.PMENUITEMID - Menu item ID.
 * @param {number|boolean} params.PISSPECIAL - Special item flag.
 * @param {number|boolean} params.PISPREBOOK - Pre-booking enabled flag.
 * @param {number|boolean} params.PISKIOSK - Kiosk enabled flag.
 * @param {number} params.PMAXQTY - Maximum quantity per booking.
 * @param {number} params.PDEFAVAILQTY - Default available slot quantity.
 * @returns {Promise<Object|null>} Created template detail row (`firstRow`).
 */
export const addMenuTemplateDt = async ({
  PMENUTPLID,
  PMENUITEMID,
  PISSPECIAL,
  PISPREBOOK,
  PISKIOSK,
  PMAXQTY,
  PDEFAVAILQTY,
}) => {
  const { firstRow } = await callSP("CMSADDMENUTPLDT", [
    PMENUTPLID,
    PMENUITEMID,
    PISSPECIAL,
    PISPREBOOK,
    PISKIOSK,
    PMAXQTY,
    PDEFAVAILQTY,
  ]);
  return firstRow;
};

/**
 * Removes a menu template detail line using stored procedure `CMSREMOVEMENUTPLDT`.
 * @param {number|string} PMENUTPLDTID - Template detail ID.
 * @returns {Promise<Object|null>} Removal result row (`firstRow`).
 */
export const removeMenuTemplateDt = async (PMENUTPLDTID) => {
  const { firstRow } = await callSP("CMSREMOVEMENUTPLDT", [PMENUTPLDTID]);
  return firstRow;
};

/**
 * Lists detail items for a menu template using stored procedure `CMSLISTMENUTPLDT`.
 * @param {number|string} PMENUTPLID - Menu template ID.
 * @returns {Promise<Array<Object>>} Template detail rows (`firstSet`).
 */
export const listMenuTemplateDt = async (PMENUTPLID) => {
  const { firstSet } = await callSP("CMSLISTMENUTPLDT", [PMENUTPLID]);
  return firstSet;
};

/**
 * Bulk-generates daily meal slots and menu items from active templates using stored procedure `CMSBULKGENERATEMENU`.
 * @param {Object} params - Generation window parameters.
 * @param {number|string} params.PCANTEENID - Canteen ID.
 * @param {number|string} params.PSERVICEID - Meal service ID.
 * @param {string} params.PSTARTDATE - Start date (`YYYY-MM-DD`).
 * @param {string} params.PENDDATE - End date (`YYYY-MM-DD`).
 * @param {number|string} params.PCREATEDBY - Acting user ID.
 * @returns {Promise<{TOTALSLOTS_CREATED: number, TOTALITEMS_INSERTED: number}|Object>} Summary counts row (`firstRow` or zeroed fallback).
 */
export const bulkGenerateMenu = async ({
  PCANTEENID,
  PSERVICEID,
  PSTARTDATE,
  PENDDATE,
  PCREATEDBY,
}) => {
  const { firstRow } = await callSP("CMSBULKGENERATEMENU", [
    PCANTEENID,
    PSERVICEID,
    PSTARTDATE,
    PENDDATE,
    PCREATEDBY,
  ]);
  return firstRow || { TOTALSLOTS_CREATED: 0, TOTALITEMS_INSERTED: 0 };
};

/**
 * Generates a suggested menu template item draft using stored procedure `CMSDRAFTMENUTPL`.
 * @param {Object} params - Draft generation parameters.
 * @param {number|string|null} [params.PCANTEENID=null] - Optional canteen ID.
 * @param {number|string} params.PSERVICEID - Meal service ID.
 * @param {number} [params.PCOUNT=6] - Number of items to include in the draft.
 * @returns {Promise<Array<Object>>} Suggested menu item rows (`firstSet`).
 */
export const draftMenuTemplate = async ({ PCANTEENID = null, PSERVICEID, PCOUNT = 6 }) => {
  const { firstSet } = await callSP("CMSDRAFTMENUTPL", [
    PCANTEENID,
    PSERVICEID,
    PCOUNT,
  ]);
  return firstSet;
};
