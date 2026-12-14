import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";

import {
  createDaySlot,
  updateDaySlot,
  fetchDaySlots,
  fetchDaySlot,
} from "./dayslot.service.js";

/** Lists day slots matching query filters (`GET /api/day-slots`). */
export const getDaySlotsController = asyncHandler(async (req, res) => {
  const data = await fetchDaySlots(req.query);
  if (data && data.pagination) {
    return sendSuccess(res, data.rows, "Day slots fetched successfully", 200, data.pagination);
  }
  return sendSuccess(res, data, "Day slots fetched successfully");
});

/** Retrieves a single day slot by ID (`GET /api/day-slots/:id`). */
export const getDaySlotController = asyncHandler(async (req, res) => {
  const data = await fetchDaySlot(req.validated.params.id);
  return sendSuccess(res, data, "Day slot fetched successfully");
});

/** Creates a new day slot (`POST /api/day-slots`). */
export const createDaySlotController = asyncHandler(async (req, res) => {
  const data = await createDaySlot(req.validated.body, req.user.USERID);
  return sendSuccess(res, data, "Day slot created successfully", 201);
});

/** Updates an existing day slot (`PUT /api/day-slots/:id`). */
export const updateDaySlotController = asyncHandler(async (req, res) => {
  const data = await updateDaySlot(
    req.validated.params.id,
    req.validated.body,
    req.user.USERID
  );

  return sendSuccess(res, data, "Day slot updated successfully");
});
