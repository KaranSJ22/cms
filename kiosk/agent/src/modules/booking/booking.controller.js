import * as BookingService from "./booking.service.js";
import { sendSuccess } from "../../common/responses/apiResponse.js";

export const bookNextDayController = async (req, res, next) => {
  try {
    const payload = req.validated?.body || req.body;
    const result = await BookingService.bookNextDay(payload, req.kioskCustomerSession);
    return sendSuccess(res, result, "Pre-booking created successfully", 201);
  } catch (error) {
    next(error);
  }
};

export const cancelBookingController = async (req, res, next) => {
  try {
    const payload = req.validated?.body || req.body;
    const result = await BookingService.cancelBooking(payload, req.kioskCustomerSession);
    return sendSuccess(res, result, "Booking cancelled successfully");
  } catch (error) {
    next(error);
  }
};
