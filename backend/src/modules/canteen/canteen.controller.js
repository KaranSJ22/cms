import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as CanteenService from "./canteen.service.js";

/** Lists canteen facilities, optionally filtered by center (`GET /api/canteens`). */
export const getCanteens = asyncHandler(async (req, res) => {
  const centerId = req.query.CENTERID || req.query.centerId || null;
  const canteens = await CanteenService.getCanteens({
    CENTERID: centerId ? Number(centerId) : null,
  });

  return sendSuccess(res, canteens, "Canteens retrieved successfully");
});

/** Retrieves a single canteen facility by ID (`GET /api/canteens/:id`). */
export const getCanteenByIdController = asyncHandler(async (req, res) => {
  const canteenId = Number(req.params.id);
  const canteen = await CanteenService.getCanteenById(canteenId);
  return sendSuccess(res, canteen, "Canteen details retrieved successfully");
});

/** Creates a new canteen facility (`POST /api/canteens`). */
export const createCanteenController = asyncHandler(async (req, res) => {
  const canteen = await CanteenService.createCanteen(req.body, req.user.USERID);
  return sendSuccess(res, canteen, "Canteen facility created successfully", 201);
});

/** Updates a canteen facility (`PUT /api/canteens/:id`). */
export const updateCanteenController = asyncHandler(async (req, res) => {
  const canteenId = Number(req.params.id);
  const canteen = await CanteenService.updateCanteen(canteenId, req.body);
  return sendSuccess(res, canteen, "Canteen facility updated successfully");
});

/** Deactivates a canteen facility (`DELETE /api/canteens/:id`). */
export const deactivateCanteenController = asyncHandler(async (req, res) => {
  const canteenId = Number(req.params.id);
  const canteen = await CanteenService.deactivateCanteen(canteenId);
  return sendSuccess(res, canteen, "Canteen facility deactivated successfully");
});

/** Activates a canteen facility (`PATCH /api/canteens/:id/activate`). */
export const activateCanteenController = asyncHandler(async (req, res) => {
  const canteenId = Number(req.params.id);
  const canteen = await CanteenService.activateCanteen(canteenId);
  return sendSuccess(res, canteen, "Canteen facility activated successfully");
});

/** Lists all campus centers (`GET /api/canteens/centers`). */
export const listCentersController = asyncHandler(async (req, res) => {
  const centers = await CanteenService.listCenters();
  return sendSuccess(res, centers, "Campus centers retrieved successfully");
});

/** Registers a new campus center (`POST /api/canteens/centers`). */
export const createCenterController = asyncHandler(async (req, res) => {
  const result = await CanteenService.createCenter(req.body);
  return sendSuccess(res, result, "Campus center registered successfully", 201);
});

