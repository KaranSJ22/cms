import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import {
  createItemPrice,
  deactivateItemPrice,
  fetchEffectiveItemPrice,
  fetchEffectiveItemPrices,
  fetchItemPriceHistory,
} from "./pricing.service.js";

/** Creates a new effective-dated item price schedule for a menu item. */
export const createItemPriceController = asyncHandler(async (req, res) => {
  const data = await createItemPrice(
    req.validated.params.menuItemId,
    req.validated.body,
    req.user.USERID
  );

  return sendSuccess(res, data, "Item price created successfully", 201);
});

/** Retrieves grouped pricing history for a menu item. */
export const getItemPriceHistoryController = asyncHandler(async (req, res) => {
  const data = await fetchItemPriceHistory(req.validated.params.menuItemId);
  return sendSuccess(res, data, "Item price history fetched successfully");
});

/** Retrieves effective prices across customer types for a menu item and service date. */
export const getEffectiveItemPricesController = asyncHandler(async (req, res) => {
  const data = await fetchEffectiveItemPrices(
    req.validated.params.menuItemId,
    req.validated.query.serviceDate
  );
  return sendSuccess(res, data, "Effective item prices fetched successfully");
});

/** Retrieves the effective price for a menu item and specific customer type on a service date. */
export const getEffectiveItemPriceController = asyncHandler(async (req, res) => {
  const data = await fetchEffectiveItemPrice(
    req.validated.params.menuItemId,
    req.validated.params.customerTypeCode,
    req.validated.query.serviceDate
  );
  return sendSuccess(res, data, "Effective item price fetched successfully");
});

/** Deactivates an item price schedule by ID. */
export const deactivateItemPriceController = asyncHandler(async (req, res) => {
  const data = await deactivateItemPrice(req.validated.params.itemPriceId);
  return sendSuccess(res, data, "Item price deactivated successfully");
});
