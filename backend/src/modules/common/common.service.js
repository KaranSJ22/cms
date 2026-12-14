import {
  getAllStatus,
  getAllCustomerTypes,
  getAllScreens,
  getAllAutonos,
} from "./common.repository.js";

/**
 * Fetches status definitions, optionally filtered by status group.
 *
 * @param {string|null} [statusGrp=null] - Optional status group filter
 * @returns {Promise<Array<object>>} Status records
 */
export const fetchStatus = async (statusGrp = null) => {
  return await getAllStatus(statusGrp);
};

/**
 * Fetches all customer type definitions.
 *
 * @returns {Promise<Array<object>>} Customer type records
 */
export const fetchCustomerTypes = async () => {
  return await getAllCustomerTypes();
};

/**
 * Fetches all application screen definitions.
 *
 * @returns {Promise<Array<object>>} Screen configuration rows
 */
export const fetchScreens = async () => {
  return await getAllScreens();
};

/**
 * Fetches all auto-numbering sequence configurations.
 *
 * @returns {Promise<Array<object>>} Auto-number configuration rows
 */
export const fetchAutonos = async () => {
  return await getAllAutonos();
};