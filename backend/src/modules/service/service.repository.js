import { callSP } from "../../db/connection.js";

/**
 * Lists all canteen meal services via SP `CMSLISTSERV`.
 * @returns {Promise<Array<Object>>} Service master records from firstSet.
 */
export const getServices = async () => {
  const { firstSet } = await callSP("CMSLISTSERV");
  return firstSet;
};

/**
 * Fetches a single service record by ID via SP `CMSGETSERV`.
 * @param {number} SERVICEID - Service identifier.
 * @returns {Promise<Object|null>} Service record from firstRow, or null if not found.
 */
export const getServiceById = async (SERVICEID) => {
  const { firstRow } = await callSP("CMSGETSERV", [SERVICEID]);
  return firstRow;
};

/**
 * Creates a new meal service record via SP `CMSADDSERV`.
 * @param {Object} params - Service creation payload.
 * @param {string} params.SERVCODE - Unique service code.
 * @param {string} params.SERVNAME - Service display name.
 * @param {string} params.DEFSTART - Default start time.
 * @param {string} params.DEFEND - Default end time.
 * @param {number} params.CREATEDBY - Creator user ID.
 * @returns {Promise<Object|null>} Newly created service row from firstRow.
 */
export const createService = async ({
  SERVCODE,
  SERVNAME,
  DEFSTART,
  DEFEND,
  CREATEDBY,
}) => {
  const { firstRow } = await callSP("CMSADDSERV", [
    SERVCODE,
    SERVNAME,
    DEFSTART,
    DEFEND,
    CREATEDBY,
  ]);

  return firstRow;
};

/**
 * Updates an existing meal service record via SP `CMSUPDSERV`.
 * @param {Object} params - Service update payload.
 * @param {number} params.SERVICEID - Service identifier.
 * @param {string} params.SERVNAME - Updated service display name.
 * @param {string} params.DEFSTART - Updated default start time.
 * @param {string} params.DEFEND - Updated default end time.
 * @param {string} params.STATUS - Updated status code.
 * @param {number} params.CHANGEDBY - Modifier user ID.
 * @param {string|null} [params.CHGREASON=null] - Optional reason for change.
 * @returns {Promise<boolean>} Returns true after stored procedure execution completes.
 */
export const updateService = async ({
  SERVICEID,
  SERVNAME,
  DEFSTART,
  DEFEND,
  STATUS,
  CHANGEDBY,
  CHGREASON = null,
}) => {
  await callSP("CMSUPDSERV", [
    SERVICEID,
    SERVNAME,
    DEFSTART,
    DEFEND,
    STATUS,
    CHANGEDBY,
    CHGREASON,
  ]);

  return true;
};
