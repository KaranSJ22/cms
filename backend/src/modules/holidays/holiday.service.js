import * as HolidayRepository from "./holiday.repository.js";
import { NotFoundError } from "../../common/errors/appError.js";

/**
 * Creates a new holiday entry.
 *
 * @param {object} data - Validated holiday creation payload with `PCREATEDBY`
 * @returns {Promise<object|null>} Created holiday record
 */
export const addHoliday = async (data) => {
  const result = await HolidayRepository.addHoliday(data);
  return result;
};

/**
 * Updates an existing holiday entry.
 *
 * @param {object} data - Validated holiday update payload with `PHOLIDAYID`
 * @returns {Promise<object|null>} Updated holiday record
 */
export const updateHoliday = async (data) => {
  const result = await HolidayRepository.updateHoliday(data);
  return result;
};

/**
 * Fetches a single holiday by ID and throws `NotFoundError` if missing.
 *
 * @param {number} id - Holiday ID
 * @returns {Promise<object>} Holiday record
 */
export const getHoliday = async (id) => {
  const result = await HolidayRepository.getHoliday(id);
  if (!result) {
    throw new NotFoundError(`Holiday with ID ${id} not found.`);
  }
  return result;
};

/**
 * Lists holidays for a year, filtering to active entries unless `includeInactive` is `true`.
 *
 * @param {number} year - Calendar year
 * @param {boolean} [includeInactive=false] - Whether to include inactive holidays
 * @returns {Promise<Array<object>>} Holiday rows
 */
export const listHolidays = async (year, includeInactive = false) => {
  const result = await HolidayRepository.listHolidays(year);
  if (includeInactive) {
    return result;
  }
  return (result || []).filter(
    (h) => h.STATUSCODE === "ACT" || h.STATUSID === 10
  );
};

/**
 * Deactivates a holiday entry by ID.
 *
 * @param {number} id - Holiday ID
 * @returns {Promise<object|null>} Deactivated holiday result row
 */
export const deactivateHoliday = async (id) => {
  const result = await HolidayRepository.deactivateHoliday(id);
  return result;
};
