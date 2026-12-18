import * as KioskService from "./kiosk.service.js";
import { sendSuccess } from "../../common/responses/apiResponse.js";
import { endCustomerSession } from "./customerSession.js";

export const scanSelfServiceController = async (req, res, next) => {
  try {
    const rfidUid = req.validated?.body?.RFIDUID || req.body?.RFIDUID;
    const result = await KioskService.scanEmployee(rfidUid);
    return sendSuccess(res, result, "Employee verified successfully");
  } catch (error) {
    next(error);
  }
};

export const passwordLoginController = async (req, res, next) => {
  try {
    const result = await KioskService.passwordLogin(req.validated?.body || req.body);
    return sendSuccess(res, result, "Employee verified successfully");
  } catch (error) {
    next(error);
  }
};

export const logoutSelfServiceController = async (req, res, next) => {
  try {
    endCustomerSession(req.get("x-kiosk-customer-session"));
    return sendSuccess(res, { loggedOut: true }, "Kiosk session ended");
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
    const ctypeCode = req.kioskCustomerSession.customer.ctypeCode;
    const customerId = req.kioskCustomerSession.customer.customerId;
    const result = KioskService.getNextDayMenu({ serviceId, ctypeCode, customerId });
    return sendSuccess(res, result, "Next day menu retrieved successfully");
  } catch (error) {
    next(error);
  }
};
