import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as officialService from "./official.service.js";

// ============================================================
// Services & Combos
// ============================================================

/** Lists official catering services for a canteen. */
export const listServicesController = asyncHandler(async (req, res) => {
  const canteenId = Number(req.query.canteenId);
  const statusId = req.query.statusId ? Number(req.query.statusId) : null;
  const services = await officialService.listServicesByCanteen(canteenId, statusId);
  return sendSuccess(res, services, "Official services retrieved successfully");
});

/** Retrieves details and combos for an official catering service. */
export const getServiceDetailsController = asyncHandler(async (req, res) => {
  const service = await officialService.getServiceDetails(req.params.id);
  return sendSuccess(res, service, "Official service details retrieved");
});

/** Creates a new official catering service. */
export const createServiceController = asyncHandler(async (req, res) => {
  const result = await officialService.createService(req.validated.body, req.user.USERID);
  return sendSuccess(res, result, "Official service created successfully", 201);
});

/** Updates an existing official catering service. */
export const updateServiceController = asyncHandler(async (req, res) => {
  const result = await officialService.updateService(req.params.id, req.validated.body, req.user.USERID);
  return sendSuccess(res, result, "Official service updated successfully");
});

/** Creates a catering combo under an official service. */
export const createComboController = asyncHandler(async (req, res) => {
  const comboId = await officialService.createCombo(req.validated.body, req.user.USERID);
  return sendSuccess(res, { OFFCOMBOID: comboId }, "Official combo created successfully", 201);
});

/** Updates an existing official catering combo. */
export const updateComboController = asyncHandler(async (req, res) => {
  await officialService.updateCombo(req.params.id, req.validated.body, req.user.USERID);
  return sendSuccess(res, null, "Official combo updated successfully");
});

/** Deletes an official catering combo. */
export const deleteComboController = asyncHandler(async (req, res) => {
  await officialService.deleteCombo(req.params.id, req.user.USERID);
  return sendSuccess(res, null, "Official combo deleted successfully");
});

/** Lists menu items available for official catering combos. */
export const listAvailableMenuItemsController = asyncHandler(async (req, res) => {
  const canteenId = req.query.canteenId ? Number(req.query.canteenId) : null;
  const items = await officialService.listAvailableMenuItems(canteenId);
  return sendSuccess(res, items, "Menu items for official services retrieved");
});

// ============================================================
// Level Mappings & Approvers
// ============================================================

/** Lists employee-to-approver-level mappings. */
export const listLevelMappingsController = asyncHandler(async (req, res) => {
  const mappings = await officialService.listLevelMappings();
  return sendSuccess(res, mappings, "Employee level mappings retrieved");
});

/** Creates or updates an employee approval level mapping. */
export const upsertLevelMappingController = asyncHandler(async (req, res) => {
  const result = await officialService.upsertLevelMapping(req.validated.body, req.user.USERID);
  return sendSuccess(res, result, "Employee level mapping saved successfully");
});

/** Lists eligible approvers for a requested approval tier. */
export const getEligibleApproversController = asyncHandler(async (req, res) => {
  const level = req.query.level; // 'L1' or 'L2'
  const approvers = await officialService.getEligibleApprovers(level, req.user.USERID);
  return sendSuccess(res, approvers, "Eligible approvers retrieved");
});

// ============================================================
// Booking Lifecycle
// ============================================================

/** Submits a new official catering booking request. */
export const createBookingController = asyncHandler(async (req, res) => {
  const result = await officialService.createOfficialBooking(req.validated.body, req.user);
  return sendSuccess(res, result, "Official booking submitted successfully", 201);
});

/** Retrieves detailed official booking information, items, and history. */
export const getBookingDetailsController = asyncHandler(async (req, res) => {
  const booking = await officialService.getOfficialBookingById(req.params.id, req.user);
  return sendSuccess(res, booking, "Official booking details retrieved");
});

/** Lists official catering bookings submitted by the authenticated customer. */
export const listMyBookingsController = asyncHandler(async (req, res) => {
  const bookings = await officialService.listMyOfficialBookings(req.user.CUSTOMERID, req.user);
  return sendSuccess(res, bookings, "My official bookings retrieved");
});

/** Modifies and resubmits a rejected official catering booking. */
export const resubmitBookingController = asyncHandler(async (req, res) => {
  const updated = await officialService.resubmitOfficialBooking(req.params.id, req.validated.body, req.user);
  return sendSuccess(res, updated, "Official booking resubmitted successfully");
});

// ============================================================
// Approver Workflow
// ============================================================

/** Lists official catering requests assigned to the authenticated approver. */
export const listAssignedApprovalsController = asyncHandler(async (req, res) => {
  const requests = await officialService.listAssignedApprovals(req.user.USERID);
  return sendSuccess(res, requests, "Assigned official requests retrieved");
});

/** Processes an approver approve/forward or reject decision on an official booking. */
export const processApproverActionController = asyncHandler(async (req, res) => {
  const { ACTION, REJREASON } = req.validated.body;
  const result = await officialService.processApproverAction({
    bookingId: req.params.id,
    action: ACTION,
    rejReason: REJREASON,
    approverUserId: req.user.USERID,
  });
  return sendSuccess(res, result, `Booking ${ACTION.toLowerCase()}d successfully`);
});

// ============================================================
// Canteen Manager Workflow
// ============================================================

/** Lists official bookings awaiting Canteen Manager confirmation for a canteen. */
export const listManagerPendingBookingsController = asyncHandler(async (req, res) => {
  const canteenId = Number(req.query.canteenId);
  const requests = await officialService.listManagerPendingBookings(canteenId);
  return sendSuccess(res, requests, "Pending manager official bookings retrieved");
});

/** Processes a Canteen Manager accept or reject decision on an official booking. */
export const processManagerActionController = asyncHandler(async (req, res) => {
  const { ACTION, REJREASON } = req.validated.body;
  const result = await officialService.processManagerAction({
    bookingId: req.params.id,
    action: ACTION,
    rejReason: REJREASON,
    managerUserId: req.user.USERID,
    canteenRoles: req.user.CANTEENROLES,
  });
  return sendSuccess(res, result, `Booking ${ACTION.toLowerCase()}ed successfully`);
});

// ============================================================
// Kitchen Preparation & Fulfillment Workflow (Staff & Manager)
// ============================================================

/** Lists confirmed official bookings for kitchen preparation. */
export const listConfirmedOfficialBookingsController = asyncHandler(async (req, res) => {
  const canteenId = Number(req.validated.query.canteenId);
  const { date, fromDate, toDate } = req.validated.query;
  const bookings = await officialService.listConfirmedOfficialBookings(canteenId, {
    date,
    fromDate,
    toDate,
  });
  return sendSuccess(res, bookings, "Confirmed official bookings retrieved");
});

/** Retrieves the aggregated official kitchen preparation summary for a target date. */
export const getOfficialKitchenPrepSummaryController = asyncHandler(async (req, res) => {
  const canteenId = Number(req.validated.query.canteenId);
  const { date } = req.validated.query;
  const summary = await officialService.getOfficialKitchenPrepSummary(canteenId, date);
  return sendSuccess(res, summary, "Official kitchen prep summary retrieved");
});

/** Updates fulfillment status of a confirmed official booking. */
export const updateBookingFulfillmentController = asyncHandler(async (req, res) => {
  const bookingId = Number(req.params.id);
  const { STATUS } = req.validated.body;
  const result = await officialService.updateBookingFulfillmentService(
    bookingId,
    STATUS,
    req.user
  );
  return sendSuccess(res, result, `Booking fulfillment updated to ${STATUS}`);
});

/** Updates kitchen preparation status for a dish on a target date. */
export const updateDishPrepStatusController = asyncHandler(async (req, res) => {
  const result = await officialService.updateDishPrepStatusService(
    req.validated.body,
    req.user
  );
  return sendSuccess(res, result, "Dish prep status updated successfully");
});
