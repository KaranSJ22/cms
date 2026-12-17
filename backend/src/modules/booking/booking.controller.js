import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { ForbiddenError } from "../../common/errors/appError.js";
import { STAFF_ROLES, isSysAdmin, hasAnyCanteenRole } from "../../utils/roles.js";
import * as bookingService from "./booking.service.js";

/** Retrieves an active pre-booking for a customer/canteen/service/date context (`GET /api/bookings/active`). */
export const getActiveBookingController = asyncHandler(async (req, res) => {
  const canLookupOther = isSysAdmin(req.user) || hasAnyCanteenRole(req.user, STAFF_ROLES);
  if (!canLookupOther && req.query.customerId && Number(req.query.customerId) !== Number(req.user.CUSTOMERID)) {
    throw new ForbiddenError("You can only view your own active booking");
  }
  const customerId = req.user.CUSTOMERID || (canLookupOther ? req.query.customerId : null);
  if (!customerId) {
    return sendSuccess(res, null, "No customer identified");
  }

  const data = await bookingService.getActiveBooking({
    customerId: Number(customerId),
    canteenId: Number(req.query.canteenId),
    serviceId: Number(req.query.serviceId),
    serviceDate: req.query.serviceDate,
  });

  return sendSuccess(res, data, "Active booking fetched successfully");
});

/** Retrieves a single booking by ID (`GET /api/bookings/:id`). */
export const getBookingController = asyncHandler(async (req, res) => {
  const data = await bookingService.getBooking(req.params.id, req.user);
  return sendSuccess(res, data, "Booking fetched successfully");
});

/** Lists bookings or paginated customer booking history (`GET /api/bookings`). */
export const getBookingsController = asyncHandler(async (req, res) => {
  const filters = {
    PCUSTOMERID: req.query.customerId ? Number(req.query.customerId) : null,
    PSERVICEID: req.query.serviceId ? Number(req.query.serviceId) : null,
    PSTARTDATE: req.query.startDate || req.query.fromDate || null,
    PENDDATE: req.query.endDate || req.query.toDate || null,
    PSTATUS: req.query.status || null,
    PCANTEENID: req.query.canteenId ? Number(req.query.canteenId) : null,
    page: req.query.page ? Number(req.query.page) : null,
    pageSize: req.query.pageSize ? Number(req.query.pageSize) : null,
  };
  const result = await bookingService.listBookings(filters, req.user);
  if (result && result.pagination) {
    return sendSuccess(res, result.rows, "Bookings retrieved successfully", 200, result.pagination);
  }
  return sendSuccess(res, result, "Bookings retrieved successfully");
});

/** Retrieves kitchen prep item totals for a day slot (`GET /api/bookings/kitchen-prep`). */
export const getKitchenPrepController = asyncHandler(async (req, res) => {
  const data = await bookingService.fetchKitchenPrep(req.validated.query.daySlotId, req.user);
  return sendSuccess(res, data, "Kitchen prep data retrieved successfully");
});

/** Creates a new meal booking (`POST /api/bookings`). */
export const createBookingController = asyncHandler(async (req, res) => {
  const data = await bookingService.createBooking(req.validated.body, req.user);
  return sendSuccess(res, data, "Booking created successfully", 201);
});

/** Incrementally adds an item to an active booking (`POST /api/bookings/:id/items`). */
export const addBookingItemController = asyncHandler(async (req, res) => {
  const data = await bookingService.addBookingItem(
    req.params.id,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, data, "Booking item added successfully", 201);
});

/** Atomically replaces all items in an active booking (`PUT /api/bookings/:id/items`). */
export const updateBookingItemsBatchController = asyncHandler(async (req, res) => {
  const data = await bookingService.updateBookingItemsBatch(
    req.params.id,
    req.validated.body.items,
    req.user
  );
  return sendSuccess(res, data, "Booking items updated successfully");
});

/** Updates the quantity of an existing booking item (`PUT /api/bookings/:id/items/:itemId`). */
export const updateBookingItemController = asyncHandler(async (req, res) => {
  const data = await bookingService.updateBookingItemQty(
    req.params.id,
    req.params.itemId,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, data, "Booking item updated successfully");
});

/** Cancels a single item on an active booking (`PATCH /api/bookings/:id/items/:itemId/cancel`). */
export const cancelBookingItemController = asyncHandler(async (req, res) => {
  const data = await bookingService.cancelBookingItem(
    req.params.id,
    req.params.itemId,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, data, "Booking item cancelled successfully");
});

/** Cancels an entire booking (`PATCH /api/bookings/:id/cancel`). */
export const cancelBookingController = asyncHandler(async (req, res) => {
  const data = await bookingService.cancelBooking(
    req.params.id,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, data, "Booking cancelled successfully");
});

/** Marks an entire booking as served (`PATCH /api/bookings/:id/serve`). */
export const serveBookingController = asyncHandler(async (req, res) => {
  const data = await bookingService.serveBooking(
    req.params.id,
    req.validated.body,
    req.user.USERID,
    req.kiosk?.kioskId || null,
    req.user
  );
  return sendSuccess(res, data, "Booking served successfully");
});

/** Marks a booking as no-show (`PATCH /api/bookings/:id/no-show`). */
export const noShowBookingController = asyncHandler(async (req, res) => {
  const data = await bookingService.noShowBooking(
    req.params.id,
    req.validated.body,
    req.user.USERID,
    req.user
  );
  return sendSuccess(res, data, "Booking marked as no-show successfully");
});

/** Runs the end-of-day batch no-show sweep (`POST /api/bookings/no-show-sweep`). */
export const runNoShowSweepController = asyncHandler(async (req, res) => {
  const { PSERVICEDATE = null, PSERVICEID = null } = req.validated?.body || {};
  const data = await bookingService.runEndOfDayNoShowSweep({
    cutoffDate: PSERVICEDATE,
    serviceId: PSERVICEID,
    changedBy: req.user.USERID,
  });
  return sendSuccess(res, data, "End-of-day no-show sweep completed");
});

/** Toggles kiosk availability on a day menu item (`PATCH /api/bookings/kiosk-toggle/:dayMenuId`). */
export const toggleKioskController = asyncHandler(async (req, res) => {
  const data = await bookingService.toggleKiosk(
    req.params.dayMenuId,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, data, "Kiosk availability toggled successfully");
});

/** Scans an RFID badge to retrieve today's active bookings (`POST /api/bookings/scan-rfid`). */
export const scanRfidController = asyncHandler(async (req, res) => {
  const data = await bookingService.scanRfid(
    req.validated.body.PRFIDHASH,
    req.validated.body.PSERVICEID
  );
  return sendSuccess(res, data, "RFID scanned successfully");
});

/** Marks a specific booking item as served (`PATCH /api/bookings/:id/items/:itemId/serve`). */
export const serveBookingItemController = asyncHandler(async (req, res) => {
  const data = await bookingService.serveBookingItem(
    req.params.id,
    req.params.itemId,
    req.validated.body,
    req.user.USERID,
    req.user
  );
  return sendSuccess(res, data, "Booking item served successfully");
});

/** Resolves an active booking at the serving counter by identifier (`GET /api/bookings/resolve/:identifier`). */
export const resolveBookingController = asyncHandler(async (req, res) => {
  const canteenId = req.query.canteenId || req.user?.CANTEENROLES?.[0]?.CANTEENID || null;
  const serviceId = req.query.serviceId || null;
  const kioskId = req.query.kioskId || null;
  const daySlotId = req.query.daySlotId || null;
  const data = await bookingService.resolveBooking(req.params.identifier, canteenId, serviceId, kioskId, daySlotId, req.user);
  return sendSuccess(res, data, "Booking resolved successfully");
});

/** Creates a batch of weekly pass bookings (`POST /api/bookings/weekly-batch`). */
export const createWeeklyBookingBatchController = asyncHandler(async (req, res) => {
  const result = await bookingService.createWeeklyBookingBatch(req.validated.body, req.user);
  return sendSuccess(res, result, "Weekly meal pass booked successfully!", 201);
});

/** Retrieves the weekly published menu with holidays and existing bookings (`GET /api/bookings/weekly-menu`). */
export const getWeeklyPublishedMenuController = asyncHandler(async (req, res) => {
  const result = await bookingService.getWeeklyPublishedMenu(
    {
      canteenId: req.query.canteenId,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    },
    req.user
  );
  return sendSuccess(res, result, "Weekly published menu retrieved successfully");
});

/** Generates a printable booking report (`GET /api/bookings/print-report`). */
export const getBookingPrintReportController = asyncHandler(async (req, res) => {
  const result = await bookingService.getBookingPrintReport(
    req.validated.query,
    req.user
  );
  return sendSuccess(res, result, "Booking print report generated successfully");
});

/** Retrieves today's meal slots for counter operations (`GET /api/bookings/today-slots`). */
export const getTodaySlotsController = asyncHandler(async (req, res) => {
  const canteenId = req.validated?.query?.canteenId || null;
  const result = await bookingService.getTodaySlots(canteenId, req.user);
  return sendSuccess(res, result, "Today's meal slots retrieved successfully");
});

/** Retrieves the currently active meal slot for counter operations (`GET /api/bookings/current-slot`). */
export const getCurrentSlotController = asyncHandler(async (req, res) => {
  const canteenId = req.validated?.query?.canteenId || null;
  const result = await bookingService.getCurrentSlot(canteenId, req.user);
  return sendSuccess(res, result, "Current meal slot retrieved successfully");
});

