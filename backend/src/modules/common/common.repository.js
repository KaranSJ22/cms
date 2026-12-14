import { callSP } from "../../db/connection.js";

/**
 * Lists system status definitions, optionally filtered by status group, via `CMSLISTSTATUS`.
 *
 * @param {string|null} [statusGrp=null] - Optional status group code
 * @returns {Promise<Array<object>>} Status records
 */
export const getAllStatus = async (statusGrp = null) => {
  const { firstSet } = await callSP("CMSLISTSTATUS", [statusGrp || null]);
  return firstSet;
};

/**
 * Lists all customer type lookup records via `CMSLISTCUSTTYPE`.
 *
 * @returns {Promise<Array<object>>} Customer type records
 */
export const getAllCustomerTypes = async () => {
  const { firstSet } = await callSP("CMSLISTCUSTTYPE");
  return firstSet;
};

/**
 * Lists all application screen definitions via `CMSLISTSCREEN`.
 *
 * @returns {Promise<Array<object>>} Screen configuration rows
 */
export const getAllScreens = async () => {
  const { firstSet } = await callSP("CMSLISTSCREEN");
  return firstSet;
};

/**
 * Lists auto-numbering sequence configurations via `CMSLISTAUTONO`.
 *
 * @returns {Promise<Array<object>>} Auto-number configuration rows
 */
export const getAllAutonos = async () => {
  const { firstSet } = await callSP("CMSLISTAUTONO");
  return firstSet;
};
