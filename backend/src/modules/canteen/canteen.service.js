import { BadRequestError, NotFoundError } from "../../common/errors/appError.js";
import * as CanteenRepository from "./canteen.repository.js";

/**
 * Lists canteen facilities, optionally filtered by campus center.
 *
 * @param {object} [filters={}] - Filter options (`CENTERID`)
 * @returns {Promise<Array<object>>} Canteen facility rows
 */
export const getCanteens = async (filters = {}) => {
  return await CanteenRepository.getCanteens(filters);
};

/**
 * Fetches a single canteen facility by ID and throws `NotFoundError` if missing.
 *
 * @param {number} canteenId - Canteen ID
 * @returns {Promise<object>} Canteen details record
 */
export const getCanteenById = async (canteenId) => {
  const canteen = await CanteenRepository.getCanteenById(canteenId);
  if (!canteen) {
    throw new NotFoundError(`Canteen with ID ${canteenId} not found`);
  }
  return canteen;
};

/**
 * Creates a canteen facility, defaulting `CENTERID` to the first active campus center when omitted.
 *
 * @param {object} canteenData - Validated canteen creation payload
 * @param {number} userId - Authenticated creating user ID
 * @returns {Promise<object>} Newly created canteen record
 */
export const createCanteen = async (canteenData, userId) => {
  let effectiveCenterId = canteenData.CENTERID ? Number(canteenData.CENTERID) : null;
  if (!effectiveCenterId) {
    const centers = await CanteenRepository.listCenters();
    const activeCenter =
      centers.find((c) => Number(c.STATUSID) === 10 || c.STATUSCODE === "ACT") ||
      centers[0];
    if (!activeCenter) {
      throw new BadRequestError("No active campus center configured in database");
    }
    effectiveCenterId = Number(activeCenter.CENTERID);
  }

  const result = await CanteenRepository.createCanteen({
    ...canteenData,
    CENTERID: effectiveCenterId,
    USERID: userId,
  });
  return await getCanteenById(result.CANTEENID);
};

/**
 * Updates an existing canteen facility and returns the refreshed record.
 *
 * @param {number} canteenId - Canteen ID
 * @param {object} updateData - Fields to update (`CANTEENNAME`, `LOCATION`, `STATUSCODE`)
 * @returns {Promise<object>} Updated canteen record
 */
export const updateCanteen = async (canteenId, updateData) => {
  await CanteenRepository.updateCanteen({
    CANTEENID: canteenId,
    ...updateData,
  });
  return await getCanteenById(canteenId);
};

/**
 * Deactivates a canteen facility and returns the refreshed record.
 *
 * @param {number} canteenId - Canteen ID
 * @returns {Promise<object>} Updated canteen record
 */
export const deactivateCanteen = async (canteenId) => {
  await CanteenRepository.deactivateCanteen(canteenId);
  return await getCanteenById(canteenId);
};

/**
 * Activates a canteen facility and returns the refreshed record.
 *
 * @param {number} canteenId - Canteen ID
 * @returns {Promise<object>} Updated canteen record
 */
export const activateCanteen = async (canteenId) => {
  await CanteenRepository.activateCanteen(canteenId);
  return await getCanteenById(canteenId);
};

/**
 * Lists all registered campus centers.
 *
 * @returns {Promise<Array<object>>} Campus center rows
 */
export const listCenters = async () => {
  return await CanteenRepository.listCenters();
};

/**
 * Registers a new campus center.
 *
 * @param {object} centerData - Validated center payload (`CENTERCODE`, `CENTERNAME`, `LOCATION`)
 * @returns {Promise<object|null>} Created center record
 */
export const createCenter = async (centerData) => {
  const result = await CanteenRepository.createCenter(centerData);
  return result;
};

/**
 * Resolves the `CANTEENID` associated with a given operational resource
 * (`DAYSLOT`, `DAYMENU`, or `BOOKING`).
 *
 * @param {string} resourceType - Resource type identifier
 * @param {number|string} id - Resource ID
 * @returns {Promise<number|null>} Owning canteen ID, or `null` if the ID is invalid or unresolved
 */
export const getResourceCanteenId = async (resourceType, id) => {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) return null;

  return await CanteenRepository.getResourceCanteenId(resourceType, numericId);
};
