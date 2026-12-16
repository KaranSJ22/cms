import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import {
  loginUser,
  ssoLoginUser,
  rfidLoginUser,
  changeUserDefaultCanteen,
  completeSsoRegistration,
  changeOwnPassword,
  executeClientPasswordReset,
} from "./auth.service.js";

/** Authenticates a user with login ID and password (`POST /api/auth/login`). */
export const login = asyncHandler(async (req, res) => {
  const data = await loginUser(req.validated.body);

  return sendSuccess(res, data, "Login successful", 200);
});

/** Authenticates a user via an encrypted SSO token (`POST /api/auth/sso`). */
export const ssoLogin = asyncHandler(async (req, res) => {
  const data = await ssoLoginUser(req.validated.body);
  const msg = data?.REGISTRATION_REQUIRED
    ? "Registration required to complete first-time SSO onboarding"
    : "SSO Login successful";

  return sendSuccess(res, data, msg, 200);
});

/** Completes first-time permanent employee registration after SSO verification (`POST /api/auth/register`). */
export const completeRegistration = asyncHandler(async (req, res) => {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
  const registrationToken = req.validated.body.REGISTRATION_TOKEN || bearerToken;
  const defaultCanteenId = req.validated.body.DEFAULTCANTEENID || req.validated.body.CANTEENID;

  const data = await completeSsoRegistration({
    registrationToken,
    defaultCanteenId,
  });

  return sendSuccess(res, data, "Registration completed successfully", 201);
});

/** Changes password for the currently authenticated local user (`POST /api/auth/change-password`). */
export const changePasswordController = asyncHandler(async (req, res) => {
  const data = await changeOwnPassword(req.user, req.validated.body);

  return sendSuccess(res, data, "Password changed successfully", 200);
});

/** Invokes the client password-reset stored procedure endpoint (`POST /api/auth/reset-password`). */
export const resetPasswordController = asyncHandler(async (req, res) => {
  const data = await executeClientPasswordReset(req.validated.body);

  return sendSuccess(res, data, "Password reset procedure executed successfully", 200);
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