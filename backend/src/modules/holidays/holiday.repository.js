import { callSP } from "../../db/connection.js";

/**
 * Creates a new holiday entry via `CMSADDHOLIDAY`.
 *
 * @param {object} params - Holiday creation payload
 * @param {string} params.PHOLIDAYDATE - Holiday date (`YYYY-MM-DD`)
 * @param {string} params.PHOLIDAYNAME - Holiday name/description
 * @param {string} params.PHOLIDAYTYPE - Holiday type code
 * @param {number|boolean} params.PISRECURRING - Recurring annually flag
 * @param {number} params.PCREATEDBY - Creating user ID
 * @returns {Promise<object|null>} Created holiday record
 */
export const addHoliday = async ({
  PHOLIDAYDATE,
  PHOLIDAYNAME,
  PHOLIDAYTYPE,
  PISRECURRING,
  PCREATEDBY,
}) => {
  const { firstRow } = await callSP("CMSADDHOLIDAY", [
    PHOLIDAYDATE,
    PHOLIDAYNAME,
    PHOLIDAYTYPE,
    PISRECURRING,
    PCREATEDBY,
  ]);
  return firstRow;
};

/**
 * Updates an existing holiday entry via `CMSUPDHOLIDAY`.
 *
 * @param {object} params - Holiday update payload
 * @param {number} params.PHOLIDAYID - Holiday ID
 * @param {string} params.PHOLIDAYDATE - Holiday date (`YYYY-MM-DD`)
 * @param {string} params.PHOLIDAYNAME - Holiday name/description
 * @param {string} params.PHOLIDAYTYPE - Holiday type code
 * @param {number|boolean} params.PISRECURRING - Recurring annually flag
 * @param {string} params.PSTATUSCODE - Status code (`ACT` or `INA`)
 * @returns {Promise<object|null>} Updated holiday record
 */
export const updateHoliday = async ({
  PHOLIDAYID,
  PHOLIDAYDATE,
  PHOLIDAYNAME,
  PHOLIDAYTYPE,
  PISRECURRING,
  PSTATUSCODE,
}) => {
  const { firstRow } = await callSP("CMSUPDHOLIDAY", [
    PHOLIDAYID,
    PHOLIDAYDATE,
    PHOLIDAYNAME,
    PHOLIDAYTYPE,
    PISRECURRING,
    PSTATUSCODE,
  ]);
  return firstRow;
};

/**
 * Fetches a single holiday by ID via `CMSGETHOLIDAY`.
 *
 * @param {number} PHOLIDAYID - Holiday ID
 * @returns {Promise<object|null>} Holiday record or `null` if not found
 */
export const getHoliday = async (PHOLIDAYID) => {
  const { firstRow } = await callSP("CMSGETHOLIDAY", [PHOLIDAYID]);
  return firstRow;
};

/**
 * Lists holidays for a given year via `CMSLISTHOLIDAY`.
 *
 * @param {number} PYEAR - Calendar year
 * @returns {Promise<Array<object>>} Holiday records for the requested year
 */
export const listHolidays = async (PYEAR) => {
  const { firstSet } = await callSP("CMSLISTHOLIDAY", [PYEAR]);
  return firstSet;
};

/**
 * Deactivates a holiday entry via `CMSDEACTHOLIDAY`.
 *
 * @param {number} PHOLIDAYID - Holiday ID
 * @returns {Promise<object|null>} Deactivated holiday result row
 */
export const deactivateHoliday = async (PHOLIDAYID) => {
  const { firstRow } = await callSP("CMSDEACTHOLIDAY", [PHOLIDAYID]);
  return firstRow;
};
