import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";

import {
  createService,
  updateService,
  fetchServices,
  fetchService,
} from "./service.service.js";

/** Lists all meal services (GET /api/services). */
export const getServicesController = asyncHandler(async (req, res) => {
  const data = await fetchServices();
  return sendSuccess(res, data, "Services fetched successfully");
});

/** Retrieves a single meal service by ID (GET /api/services/:id). */
export const getServiceController = asyncHandler(async (req, res) => {
  const data = await fetchService(req.validated.params.id);
  return sendSuccess(res, data, "Service fetched successfully");
});

/** Creates a new meal service (POST /api/services). */
export const createServiceController = asyncHandler(async (req, res) => {
  const data = await createService(req.validated.body, req.user.USERID);
  return sendSuccess(res, data, "Service created successfully", 201);
});

/** Updates an existing meal service (PUT /api/services/:id). */
export const updateServiceController = asyncHandler(async (req, res) => {
  const data = await updateService(
    req.validated.params.id,
    req.validated.body,
    req.user.USERID
  );

  return sendSuccess(res, data, "Service updated successfully");
});
