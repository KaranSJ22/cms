import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { ForbiddenError } from "../../common/errors/appError.js";
import { ROLES, isSysAdmin, getUserCanteenIds } from "../../utils/roles.js";
import {
  getWorkspace,
  updateMenuItems,
  submitDayMenu,
  approveDayMenu,
  rejectDayMenu,
  fetchPendingDayMenus,
  fetchPublishedMenu,
  bulkCreateDayMenu,
} from "./daymenu.service.js";

/** Retrieves day menu workspace items for a day slot (`GET /api/day-menus/slots/:daySlotId`). */
export const getDayMenuWorkspaceController = asyncHandler(async (req, res) => {
  const daySlotId = req.validated?.params?.daySlotId || req.params.daySlotId || req.params.id;
  const data = await getWorkspace(daySlotId);
  return sendSuccess(res, data, "Day menu workspace fetched successfully");
});

/** Replaces menu items for a day slot (`PUT /api/day-menus/slots/:daySlotId`). */
export const updateMenuItemsController = asyncHandler(async (req, res) => {
  const daySlotId = req.validated?.params?.daySlotId || req.params.daySlotId || req.params.id;
  const data = await updateMenuItems(
    daySlotId,
    req.validated.body.ITEMSJSON,
    req.user.USERID,
    req.validated.body.REMARKS ?? null
  );
  return sendSuccess(res, data, "Day menu items replaced successfully");
});

/** Submits a day menu for manager approval (`POST /api/day-menus/slots/:daySlotId/submit`). */
export const submitDayMenuController = asyncHandler(async (req, res) => {
  const daySlotId = req.validated?.params?.daySlotId || req.params.daySlotId || req.params.id;
  const data = await submitDayMenu(daySlotId, req.user.USERID);
  return sendSuccess(res, data, "Day menu submitted for approval successfully");
});

/** Approves a pending day menu (`POST /api/day-menus/slots/:daySlotId/approve`). */
export const approveDayMenuController = asyncHandler(async (req, res) => {
  const daySlotId = req.validated?.params?.daySlotId || req.params.daySlotId || req.params.id;
  const data = await approveDayMenu(
    daySlotId,
    req.validated.body.REMARKS,
    req.user.USERID
  );
  return sendSuccess(res, data, "Day menu approved successfully");
});

/** Rejects a pending day menu (`POST /api/day-menus/slots/:daySlotId/reject`). */
export const rejectDayMenuController = asyncHandler(async (req, res) => {
  const daySlotId = req.validated?.params?.daySlotId || req.params.daySlotId || req.params.id;
  const data = await rejectDayMenu(
    daySlotId,
    req.validated.body.REMARKS,
    req.user.USERID
  );
  return sendSuccess(res, data, "Day menu rejected successfully");
});

/** Lists pending day menus awaiting approval (`GET /api/day-menus/pending`). */
export const getPendingDayMenusController = asyncHandler(async (req, res) => {
  const canteenId = req.query.canteenId ? Number(req.query.canteenId) : null;
  const isAdmin = isSysAdmin(req.user);
  const userCanteens = getUserCanteenIds(req.user, ROLES.CNTMGR, ROLES.CNTAST);
  if (!isAdmin && canteenId && !userCanteens.includes(canteenId)) {
    throw new ForbiddenError("You are not assigned to this canteen");
  }
  let data = await fetchPendingDayMenus(canteenId);
  if (!isAdmin && !canteenId) {
    data = (data || []).filter((item) => userCanteens.includes(item.CANTEENID));
  }
  return sendSuccess(res, data, "Pending day menus fetched successfully");
});

/** Retrieves the published day menu for a canteen and date (`GET /api/day-menus/published`). */
export const viewPublishedMenuController = asyncHandler(async (req, res) => {
  const data = await fetchPublishedMenu(
    req.validated.query.canteenId,
    req.validated.query.serviceDate,
    req.user.CTYPECODE || "VIS"
  );
  return sendSuccess(res, data, "Published menu fetched successfully");
});

/** Creates day slots and menu items for 7 consecutive days (`POST /api/day-menus/bulk`). */
export const bulkCreateDayMenuController = asyncHandler(async (req, res) => {
  const data = await bulkCreateDayMenu(req.validated.body, req.user);
  const action = req.validated.body.ACTION || "PUBLISH";
  const message =
    action === "DRAFT"
      ? "7-day bulk menu saved as draft successfully"
      : action === "SUBMIT"
        ? "7-day bulk menu submitted for manager approval successfully"
        : "7-day bulk menu published successfully";
  return sendSuccess(res, data, message, 201);
});
