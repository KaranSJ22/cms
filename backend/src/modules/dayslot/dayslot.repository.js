import { callSP } from "../../db/connection.js";

/**
 * Lists day slots matching optional filter and pagination parameters via `CMSLISTSLOT`.
 *
 * @param {object} [filters={}] - Filter and pagination options
 * @param {number|null} [filters.SERVICEID=null] - Meal service ID filter
 * @param {number|null} [filters.CANTEENID=null] - Canteen ID filter
 * @param {string|null} [filters.DATEFROM=null] - Start date filter (`YYYY-MM-DD`)
 * @param {string|null} [filters.DATETO=null] - End date filter (`YYYY-MM-DD`)
 * @param {number|null} [filters.PAGE=null] - 1-based page number
 * @param {number|null} [filters.PAGESIZE=null] - Rows per page
 * @returns {Promise<Array<object>>} Day slot rows (with optional pagination columns)
 */
export const getDaySlots = async ({
  SERVICEID = null,
  CANTEENID = null,
  DATEFROM = null,
  DATETO = null,
  PAGE = null,
  PAGESIZE = null,
} = {}) => {
  const { firstSet } = await callSP("CMSLISTSLOT", [
    SERVICEID,
    CANTEENID,
    DATEFROM,
    DATETO,
    PAGE ? Number(PAGE) : null,
    PAGESIZE ? Number(PAGESIZE) : null,
  ]);

  return firstSet;
};

/**
 * Fetches a single day slot by ID via `CMSGETSLOT`.
 *
 * @param {number|string} DAYSLOTID - Day slot ID
 * @returns {Promise<object|null>} Day slot record or `null` if not found
 */
export const getDaySlotById = async (DAYSLOTID) => {
  const { firstRow } = await callSP("CMSGETSLOT", [DAYSLOTID]);
  return firstRow;
};

/**
 * Creates a new meal day slot via `CMSADDSLOT`.
 *
 * @param {object} params - Day slot creation payload
 * @param {number} params.CANTEENID - Canteen ID
 * @param {number} params.SERVICEID - Meal service ID
 * @param {string} [params.SERVICEDATE] - Serving date (`YYYY-MM-DD`)
 * @param {string} [params.SERVDATE] - Alternate serving date field (`YYYY-MM-DD`)
 * @param {string} params.STARTTIME - Slot start time (`HH:mm:ss`)
 * @param {string} params.ENDTIME - Slot end time (`HH:mm:ss`)
 * @param {number} params.CREATEDBY - Creating user ID
 * @returns {Promise<object|null>} Created slot summary containing `DAYSLOTID`
 */
export const createDaySlot = async ({
  CANTEENID,
  SERVICEID,
  SERVICEDATE,
  SERVDATE,
  STARTTIME,
  ENDTIME,
  CREATEDBY,
}) => {
  const { firstRow } = await callSP("CMSADDSLOT", [
    CANTEENID,
    SERVICEID,
    SERVICEDATE || SERVDATE,
    STARTTIME,
    ENDTIME,
    CREATEDBY,
  ]);

  return firstRow;
};

/**
 * Updates an existing day slot's timings or status via `CMSUPDSLOT`.
 *
 * @param {object} params - Day slot update payload
 * @param {number|string} params.DAYSLOTID - Day slot ID
 * @param {string} params.STARTTIME - Updated start time (`HH:mm:ss`)
 * @param {string} params.ENDTIME - Updated end time (`HH:mm:ss`)
 * @param {string} params.STATUS - Updated status code (e.g., `ACT`, `INA`)
 * @param {number} params.CHANGEDBY - Acting user ID
 * @param {string|null} [params.CHGREASON=null] - Optional reason for change
 * @returns {Promise<boolean>} `true` when the SP completes
 */
export const updateDaySlot = async ({
  DAYSLOTID,
  STARTTIME,
  ENDTIME,
  STATUS,
  CHANGEDBY,
  CHGREASON = null,
}) => {
  await callSP("CMSUPDSLOT", [
    DAYSLOTID,
    STARTTIME,
    ENDTIME,
    STATUS,
    CHANGEDBY,
    CHGREASON,
  ]);

  return true;
};
