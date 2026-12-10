import { BadRequestError, NotFoundError } from "../../common/errors/appError.js";
import * as CanteenRepository from "./canteen.repository.js";

export const getCanteens = async (filters = {}) => {
  return await CanteenRepository.getCanteens(filters);
};

export const getCanteenById = async (canteenId) => {
  const canteen = await CanteenRepository.getCanteenById(canteenId);
  if (!canteen) {
    throw new NotFoundError(`Canteen with ID ${canteenId} not found`);
  }
  return canteen;
};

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

export const updateCanteen = async (canteenId, updateData) => {
  await CanteenRepository.updateCanteen({
    CANTEENID: canteenId,
    ...updateData,
  });
  return await getCanteenById(canteenId);
};

export const deactivateCanteen = async (canteenId) => {
  await CanteenRepository.deactivateCanteen(canteenId);
  return await getCanteenById(canteenId);
};

export const activateCanteen = async (canteenId) => {
  await CanteenRepository.activateCanteen(canteenId);
  return await getCanteenById(canteenId);
};

export const listCenters = async () => {
  return await CanteenRepository.listCenters();
};

export const createCenter = async (centerData) => {
  const result = await CanteenRepository.createCenter(centerData);
  return result;
};

/**
 * Resolves the CANTEENID associated with a given operational resource
 * (DAYSLOT, DAYMENU, or BOOKING).
 */
export const getResourceCanteenId = async (resourceType, id) => {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) return null;

  return await CanteenRepository.getResourceCanteenId(resourceType, numericId);
};
