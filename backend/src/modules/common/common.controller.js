import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";

import {
  fetchStatus,
  fetchCustomerTypes,
  fetchScreens,
  fetchAutonos,
} from "./common.service.js";

/** Retrieves status lookup rows, optionally filtered by group (`GET /api/common/status`). */
export const getStatus = asyncHandler(async (req, res) => {
  const statusGrp = req.query.statusGrp || req.query.STATUSGRP || null;
  const data = await fetchStatus(statusGrp);
  return sendSuccess(res, data, "Status list fetched successfully");
});

/** Retrieves customer type lookup rows (`GET /api/common/customer-types`). */
export const getCustomerTypes = asyncHandler(async (req, res) => {
  const data = await fetchCustomerTypes();
  return sendSuccess(res, data, "Customer types fetched successfully");
});

/** Retrieves application screen definitions. */
export const getScreens = asyncHandler(async (req, res) => {
  const data = await fetchScreens();
  return sendSuccess(res, data, "Screens fetched successfully");
});

/** Retrieves auto-number sequence configurations (`GET /api/common/autonos`). */
export const getAutonos = asyncHandler(async (req, res) => {
  const data = await fetchAutonos();
  return sendSuccess(res, data, "Autonumber configuration fetched successfully");
});