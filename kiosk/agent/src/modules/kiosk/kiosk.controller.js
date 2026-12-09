import * as KioskService from "./kiosk.service.js";
import { sendSuccess } from "../../common/responses/apiResponse.js";

export const scanSelfServiceController = async (req, res, next) => {
  try {
    const identifier = req.validated?.body?.PIDENTIFIER || req.body?.PIDENTIFIER;
    const result = await KioskService.scanEmployee(identifier);
    return sendSuccess(res, result, "Employee verified successfully");
  } catch (error) {
    next(error);
  }
};

export const getNextDayServicesController = async (req, res, next) => {
  try {
    const result = KioskService.getNextDayServices();
    return sendSuccess(res, result, "Available meal services retrieved successfully");
  } catch (error) {
    next(error);
  }
};

export const getNextDayMenuController = async (req, res, next) => {
  try {
    const serviceId = req.query.serviceId ? Number(req.query.serviceId) : null;
    const ctypeCode = req.query.ctypeCode ? String(req.query.ctypeCode).trim() : null;
    const customerId = req.query.customerId ? Number(req.query.customerId) : null;
    const result = KioskService.getNextDayMenu({ serviceId, ctypeCode, customerId });
    return sendSuccess(res, result, "Next day menu retrieved successfully");
  } catch (error) {
    next(error);
  }
};
