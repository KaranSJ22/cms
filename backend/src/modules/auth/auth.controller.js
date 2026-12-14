import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { loginUser, ssoLoginUser, rfidLoginUser, changeUserDefaultCanteen } from "./auth.service.js";

/** Authenticates a user with login ID and password (`POST /api/auth/login`). */
export const login = asyncHandler(async (req, res) => {
  const data = await loginUser(req.validated.body);

  return sendSuccess(res, data, "Login successful", 200);
});

/** Authenticates a user via an encrypted SSO token (`POST /api/auth/sso`). */
export const ssoLogin = asyncHandler(async (req, res) => {
  const data = await ssoLoginUser(req.validated.body);

  return sendSuccess(res, data, "SSO Login successful", 200);
});

/** Authenticates a user via RFID badge scan (`POST /api/auth/rfid`). */
export const rfidLogin = asyncHandler(async (req, res) => {
  const data = await rfidLoginUser(req.validated.body);

  return sendSuccess(res, data, "RFID Login successful", 200);
});

/** Updates the authenticated user's default canteen (`PUT /api/auth/default-canteen`). */
export const updateDefaultCanteen = asyncHandler(async (req, res) => {
  const data = await changeUserDefaultCanteen(
    req.user.USERID,
    req.user.LOGINID,
    req.validated.body.CANTEENID
  );

  return sendSuccess(res, data, "Default canteen updated successfully", 200);
});