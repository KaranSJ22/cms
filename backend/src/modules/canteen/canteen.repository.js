import { callSP } from "../../db/connection.js";

/**
 * Lists canteen facilities, optionally filtered by campus center, via `CMSLISTCANTEEN`.
 *
 * @param {object} [filters={}] - Filter options
 * @param {number|null} [filters.CENTERID=null] - Optional campus center ID filter
 * @returns {Promise<Array<object>>} Canteen facility rows
 */
export const getCanteens = async ({ CENTERID = null } = {}) => {
  const { firstSet } = await callSP("CMSLISTCANTEEN", [CENTERID]);
  return firstSet;
};

/**
 * Fetches a single canteen facility by ID via `CMSGETCANTEEN`.
 *
 * @param {number} CANTEENID - Canteen ID
 * @returns {Promise<object|null>} Canteen record or `null` if not found
 */
export const getCanteenById = async (CANTEENID) => {
  const { firstRow } = await callSP("CMSGETCANTEEN", [CANTEENID]);
  return firstRow;
};

/**
 * Creates a new canteen facility via `CMSADDCANTEEN`.
 *
 * @param {object} params - Canteen creation payload
 * @param {number} params.CENTERID - Campus center ID
 * @param {string} params.CANTEENCODE - Unique canteen code
 * @param {string} params.CANTEENNAME - Canteen display name
 * @param {string|null} [params.LOCATION=null] - Optional physical location description
 * @param {number} params.USERID - Creating user ID
 * @returns {Promise<object|null>} Created canteen summary containing `CANTEENID`
 */
export const createCanteen = async ({
  CENTERID,
  CANTEENCODE,
  CANTEENNAME,
  LOCATION = null,
  USERID,
}) => {
  const { firstRow } = await callSP("CMSADDCANTEEN", [
    CENTERID,
    CANTEENCODE,
    CANTEENNAME,
    LOCATION,
    USERID,
  ]);
  return firstRow;
};

/**
 * Updates an existing canteen facility via `CMSUPDCANTEEN`.
 *
 * @param {object} params - Canteen update payload
 * @param {number} params.CANTEENID - Canteen ID
 * @param {string} params.CANTEENNAME - Updated canteen name
 * @param {string|null} [params.LOCATION=null] - Updated physical location
 * @param {string} [params.STATUSCODE="ACT"] - Status code (`ACT` or `INA`)
 * @returns {Promise<object|null>} Updated canteen summary row
 */
export const updateCanteen = async ({
  CANTEENID,
  CANTEENNAME,
  LOCATION = null,
  STATUSCODE = "ACT",
}) => {
  const { firstRow } = await callSP("CMSUPDCANTEEN", [
    CANTEENID,
    CANTEENNAME,
    LOCATION,
    STATUSCODE,
  ]);
  return firstRow;
};

/**
 * Deactivates a canteen facility via `CMSDEACTCANTEEN`.
 *
 * @param {number} CANTEENID - Canteen ID
 * @returns {Promise<object|null>} Operation result row
 */
export const deactivateCanteen = async (CANTEENID) => {
  const { firstRow } = await callSP("CMSDEACTCANTEEN", [CANTEENID]);
  return firstRow;
};

/**
 * Activates a canteen facility via `CMSACTCANTEEN`.
 *
 * @param {number} CANTEENID - Canteen ID
 * @returns {Promise<object|null>} Operation result row
 */
export const activateCanteen = async (CANTEENID) => {
  const { firstRow } = await callSP("CMSACTCANTEEN", [CANTEENID]);
  return firstRow;
};

/**
 * Lists all campus centers via `CMSLISTCENTER`.
 *
 * @returns {Promise<Array<object>>} Campus center rows
 */
export const listCenters = async () => {
  const { firstSet } = await callSP("CMSLISTCENTER");
  return firstSet;
};

/**
 * Creates a new campus center via `CMSADDCENTER`.
 *
 * @param {object} params - Center creation payload
 * @param {string} params.CENTERCODE - Unique center code
 * @param {string} params.CENTERNAME - Center display name
 * @param {string|null} [params.LOCATION=null] - Optional center location
 * @returns {Promise<object|null>} Created center record
 */
export const createCenter = async ({ CENTERCODE, CENTERNAME, LOCATION = null }) => {
  const { firstRow } = await callSP("CMSADDCENTER", [
    CENTERCODE,
    CENTERNAME,
    LOCATION,
  ]);
  return firstRow;
};

/**
 * Resolves the owning `CANTEENID` for an operational resource (`DAYSLOT`, `DAYMENU`, `BOOKING`) via `CMSGETRESOURCECANTEEN`.
 *
 * @param {string} resourceType - Resource type identifier
 * @param {number|string} id - Resource primary key ID
 * @returns {Promise<number|null>} Owning canteen ID, or `null` if unresolved
 */
export const getResourceCanteenId = async (resourceType, id) => {
  const { firstRow } = await callSP("CMSGETRESOURCECANTEEN", [
    resourceType,
    Number(id),
  ]);
  return firstRow?.CANTEENID || null;
};
