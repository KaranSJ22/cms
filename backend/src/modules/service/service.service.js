import {
  createService as createServiceRepository,
  updateService as updateServiceRepository,
  getServices,
  getServiceById,
} from "./service.repository.js";
import { NotFoundError, DatabaseError } from "../../common/errors/appError.js";

/**
 * Fetches all meal services.
 * @returns {Promise<Array<Object>>} List of service records.
 */
export const fetchServices = async () => {
  return await getServices();
};

/**
 * Fetches a meal service by ID and throws if missing.
 * @param {number} SERVICEID - Service identifier.
 * @returns {Promise<Object>} Service record.
 */
export const fetchService = async (SERVICEID) => {
  const service = await getServiceById(SERVICEID);

  if (!service) {
    throw new NotFoundError("Service not found");
  }

  return service;
};

/**
 * Creates a new meal service and returns the persisted record.
 * @param {Object} serviceData - Validated service fields (SERVCODE, SERVNAME, DEFSTART, DEFEND).
 * @param {number} createdByUserId - Authenticated user ID creating the service.
 * @returns {Promise<Object>} Newly created service record.
 */
export const createService = async (serviceData, createdByUserId) => {
  const created = await createServiceRepository({
    SERVCODE: serviceData.SERVCODE,
    SERVNAME: serviceData.SERVNAME,
    DEFSTART: serviceData.DEFSTART,
    DEFEND: serviceData.DEFEND,
    CREATEDBY: createdByUserId,
  });

  if (!created?.SERVICEID) {
    throw new DatabaseError("Service creation failed");
  }


  return await getServiceById(created.SERVICEID);
};

/**
 * Updates an existing meal service and returns the refreshed record.
 * @param {number} SERVICEID - Service identifier.
 * @param {Object} serviceData - Validated service fields (SERVNAME, DEFSTART, DEFEND, STATUS, CHGREASON).
 * @param {number} changedByUserId - Authenticated user ID performing the update.
 * @returns {Promise<Object>} Updated service record.
 */
export const updateService = async (
  SERVICEID,
  serviceData,
  changedByUserId
) => {
  await updateServiceRepository({
    SERVICEID,
    SERVNAME: serviceData.SERVNAME,
    DEFSTART: serviceData.DEFSTART,
    DEFEND: serviceData.DEFEND,
    STATUS: serviceData.STATUS,
    CHANGEDBY: changedByUserId,
    CHGREASON: serviceData.CHGREASON || null,
  });

  return await getServiceById(SERVICEID);
};
