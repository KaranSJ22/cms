import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import { env } from "../../config/env.js";
import {
  findLoginInfoByLoginId,
  findLoginInfoByRfid,
  updateUserDefaultCanteen,
  checkEmployeeEligibility,
  registerPermEmployee,
  changePassword,
} from "./auth.repository.js";
import { decryptToken } from "../../utils/ssoCrypto.js";
import { getCanteens } from "../canteen/canteen.service.js";
import {
  AppError,
  BadRequestError,
  ForbiddenError,
  UnauthorizedError,
} from "../../common/errors/appError.js";

const PERM_CTYPE_CODES = new Set(["PRM", "PERMEMP", "PERMANENT"]);

const generateLoginResponse = (user, CONSUMERROLES, CANTEENROLES) => {
  const systemRoles = CONSUMERROLES.map((role) => role.ROLECODE);

  const canteenRoles = CANTEENROLES.map((role) => ({
    CANTEENID: Number(role.CANTEENID),
    CANTEENNAME: role.CANTEENNAME || `Canteen #${role.CANTEENID}`,
    CANTEENCODE: role.CANTEENCODE || `CAN-${role.CANTEENID}`,
    ROLECODE: role.ROLECODE,
    ROLENAME: role.ROLENAME,
    ISDEFAULT: Number(role.ISDEFAULT) === 1,
  }));

  const defaultCanteenId = user.DEFAULTCANTEENID ? Number(user.DEFAULTCANTEENID) : null;
  const mustChangePwd = Number(user.MUSTCHANGEPWD) === 1;

  const tokenPayload = {
    USERID: user.USERID,
    LOGINID: user.LOGINID,
    CUSTOMERID: user.CUSTOMERID || null,
    CTYPECODE: user.CTYPECODE || null,
    DEFAULTCANTEENID: defaultCanteenId,
    MUSTCHANGEPWD: mustChangePwd,
    SYSTEMROLES: systemRoles,
    CANTEENROLES: canteenRoles,
  };

  const token = jwt.sign(
    tokenPayload,
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN || "15m",
    }
  );

  return {
    TOKEN: token,
    MUSTCHANGEPWD: mustChangePwd,

    USER: {
      USERID: user.USERID,
      LOGINID: user.LOGINID,
      FULLNAME: user.FULLNAME,
      EMAIL: user.EMAIL,
      MOBILENO: user.MOBILENO,
      AUTHPROV: user.AUTHPROV,
      MUSTCHANGEPWD: mustChangePwd,
      DEFAULTCANTEENID: defaultCanteenId,
      SYSTEMROLES: systemRoles,
      CANTEENROLES: canteenRoles,
    },

    CUSTOMER: user.CUSTOMERID
      ? {
        CUSTOMERID: user.CUSTOMERID,
        CTYPECODE: user.CTYPECODE,
        DISPNAME: user.DISPNAME,
        DEFAULTCANTEENID: defaultCanteenId,
      }
      : null,
  };
};

/**
 * Authenticates a user using login ID and password credentials and issues a JWT session payload.
 *
 * @param {object} credentials - Login credentials
 * @param {string} credentials.LOGINID - User login identifier
 * @param {string} credentials.PASSWORD - Plaintext password to verify against stored hash
 * @returns {Promise<{TOKEN: string, USER: object, CUSTOMER: object|null}>} Signed JWT token, user profile, and optional customer summary
 */
export const loginUser = async ({ LOGINID, PASSWORD }) => {
  const {
    USER: user,
    CONSUMERROLES,
    CANTEENROLES,
  } = await findLoginInfoByLoginId(LOGINID);

  if (!user) {
    throw new UnauthorizedError("Invalid login ID or password");
  }

  if (user.AUTHPROV === "SSO" || PERM_CTYPE_CODES.has(user.CTYPECODE) || !user.PWDHASH) {
    throw new ForbiddenError("Permanent employees must sign in using SSO");
  }

  const isPasswordValid = await bcrypt.compare(
    PASSWORD,
    user.PWDHASH
  );

  if (!isPasswordValid) {
    throw new UnauthorizedError("Invalid login ID or password");
  }

  return generateLoginResponse(user, CONSUMERROLES, CANTEENROLES);
};

/**
 * Authenticates a permanent employee using an encrypted AES-128-ECB SSO token (`username:expiry`).
 * Registered employees receive a JWT session; unregistered HR-eligible employees receive a short-lived registration token.
 *
 * @param {object} params - SSO payload
 * @param {string} [params.token] - Encrypted SSO token
 * @param {string} [params.SSO_TOKEN] - Alternate encrypted SSO token field
 * @returns {Promise<object>} Signed JWT session or registration token, employee and active canteen choices
 */
export const ssoLoginUser = async ({ token, SSO_TOKEN }) => {
  const effectiveToken = token || SSO_TOKEN;
  let rawToken;
  try {
    rawToken = decryptToken(effectiveToken);
  } catch {
    throw new UnauthorizedError("Invalid SSO token");
  }

  const parts = rawToken.split(":");
  if (parts.length !== 2) {
    throw new UnauthorizedError("Malformed SSO token");
  }

  const [rawUsername, expiryStr] = parts;
  const expiry = Number(expiryStr);

  if (!/^\d+$/.test(expiryStr) || !Number.isSafeInteger(expiry) || Date.now() >= expiry) {
    throw new UnauthorizedError("SSO token expired");
  }

  const empCode = (rawUsername || "").trim();
  const eligibility = await checkEmployeeEligibility(empCode);

  if (!["REGISTERED", "UNREGISTERED"].includes(eligibility?.STATUS)) {
    throw new UnauthorizedError("Employee is not eligible or not found in HR master");
  }

  if (eligibility.STATUS === "UNREGISTERED") {
    // Registration tokens cannot access the authenticated canteen directory.
    const canteens = (await getCanteens())
      .filter((canteen) => Number(canteen.STATUSID) === 10)
      .map(({ CANTEENID, CANTEENNAME, CENTERNAME }) => ({ CANTEENID, CANTEENNAME, CENTERNAME }));

    const registrationToken = jwt.sign(
      {
        PURPOSE: "SSO_REGISTRATION",
        EMPCODE: eligibility.EMPLOYEECODE,
      },
      env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    return {
      REGISTRATION_REQUIRED: true,
      REGISTRATION_TOKEN: registrationToken,
      CANTEENS: canteens,
      EMPLOYEE: {
        EMPCODE: eligibility.EMPLOYEECODE,
        EMPLOYEENAME: eligibility.EMPLOYEENAME,
        GRADECODE: eligibility.GRADECODE,
        DESGFULLNAME: eligibility.DESGFULLNAME,
        DIVNFULLNAME: eligibility.DIVNFULLNAME,
        EMAILIDOFFC: eligibility.EMAILIDOFFC,
      },
    };
  }

  return createSsoSession(eligibility.EMPLOYEECODE);
};

// Apply the same account checks if another request registered this login first.
const createSsoSession = async (empCode) => {
  const { USER: user, CONSUMERROLES, CANTEENROLES } = await findLoginInfoByLoginId(empCode);

  if (!user) {
    throw new UnauthorizedError("User not found via SSO");
  }

  if (user.AUTHPROV !== "SSO" || (user.CTYPECODE && !PERM_CTYPE_CODES.has(user.CTYPECODE))) {
    throw new ForbiddenError("SSO login is restricted to permanent employees");
  }

  return generateLoginResponse(user, CONSUMERROLES, CANTEENROLES);
};

/**
 * Completes first-time SSO registration for a permanent employee using a signed `SSO_REGISTRATION` token
 * and selected default canteen, then issues a full session JWT.
 *
 * @param {object} params - Registration completion input
 * @param {string} params.registrationToken - Short-lived JWT emitted by `/auth/sso`
 * @param {number} params.defaultCanteenId - Selected default canteen ID
 * @returns {Promise<{TOKEN: string, USER: object, CUSTOMER: object|null}>} Full authenticated session payload
 */
export const completeSsoRegistration = async ({ registrationToken, defaultCanteenId }) => {
  if (!registrationToken) {
    throw new UnauthorizedError("Registration token is required");
  }

  let decoded;
  try {
    decoded = jwt.verify(registrationToken, env.JWT_SECRET);
  } catch {
    throw new UnauthorizedError("Invalid or expired registration token");
  }

  if (decoded?.PURPOSE !== "SSO_REGISTRATION" || !decoded.EMPCODE) {
    throw new UnauthorizedError("Invalid registration token scope");
  }

  await registerPermEmployee({
    empCode: decoded.EMPCODE,
    defaultCanteenId,
    createdBy: null,
  });

  return createSsoSession(decoded.EMPCODE);
};

/**
 * Changes the password for an authenticated local user and issues a refreshed JWT with `MUSTCHANGEPWD: false`.
 *
 * @param {object} userContext - Authenticated `req.user` context
 * @param {object} payload - Password change request body
 * @returns {Promise<{TOKEN: string, USER: object, CUSTOMER: object|null}>} Refreshed session payload
 */
export const changeOwnPassword = async (userContext, { CURRENT_PASSWORD, OLD_PASSWORD, NEW_PASSWORD }) => {
  const { USER: existingUser } = await findLoginInfoByLoginId(userContext.LOGINID);
  if (!existingUser) {
    throw new UnauthorizedError("User not found");
  }

  if (existingUser.AUTHPROV === "SSO" || PERM_CTYPE_CODES.has(existingUser.CTYPECODE)) {
    throw new ForbiddenError("Password cannot be changed for SSO users");
  }

  const currentPwd = CURRENT_PASSWORD ?? OLD_PASSWORD ?? null;
  if (!currentPwd) throw new BadRequestError("CURRENT_PASSWORD is required");
  if (!(await bcrypt.compare(currentPwd, existingUser.PWDHASH || ""))) {
    throw new BadRequestError("Current password is incorrect");
  }
  if (currentPwd === NEW_PASSWORD) {
    throw new BadRequestError("New password must be different from your current password");
  }

  const newPwdHash = await bcrypt.hash(NEW_PASSWORD, 10);
  await changePassword(existingUser.USERID, newPwdHash);

  const {
    USER: refreshedUser,
    CONSUMERROLES,
    CANTEENROLES,
  } = await findLoginInfoByLoginId(userContext.LOGINID);

  if (!refreshedUser) {
    throw new UnauthorizedError("User not found after password update");
  }

  return generateLoginResponse(refreshedUser, CONSUMERROLES, CANTEENROLES);
};

// A procedure name alone is insufficient. Map the validated login ID to the
// client's contract here once supplied. Never forward public positional arguments.
export const executeClientPasswordReset = async () => {
  throw new AppError(
    "Client password-reset stored procedure is not configured yet (awaiting client SP name and parameter specification)",
    501
  );
};

/**
 * Authenticates a user using a staff badge or RFID UID scan and issues a JWT session payload.
 *
 * @param {object} params - RFID login payload
 * @param {string} params.rfidUid - Scanned RFID UID or badge identifier
 * @returns {Promise<{TOKEN: string, USER: object, CUSTOMER: object|null}>} Signed JWT token, user profile, and optional customer summary
 */
export const rfidLoginUser = async ({ rfidUid }) => {
  if (!rfidUid || !rfidUid.trim()) {
    throw new UnauthorizedError("Staff badge or RFID card scan is required");
  }

  const {
    USER: user,
    CONSUMERROLES,
    CANTEENROLES,
  } = await findLoginInfoByRfid(rfidUid.trim());

  if (!user) {
    throw new UnauthorizedError(`Staff badge or card "${rfidUid}" not found or unauthorized`);
  }

  if (user.ISACTIVE !== undefined && Number(user.ISACTIVE) === 0) {
    throw new UnauthorizedError("User account is inactive");
  }

  return generateLoginResponse(user, CONSUMERROLES, CANTEENROLES);
};

/**
 * Updates a user's default canteen and returns a refreshed JWT session payload.
 *
 * @param {number} userId - Authenticated user ID
 * @param {string} loginId - Authenticated user login ID
 * @param {number} canteenId - New default canteen ID
 * @returns {Promise<{TOKEN: string, USER: object, CUSTOMER: object|null}>} Refreshed JWT token, user profile, and optional customer summary
 */
export const changeUserDefaultCanteen = async (userId, loginId, canteenId) => {
  await updateUserDefaultCanteen(userId, canteenId);

  const {
    USER: user,
    CONSUMERROLES,
    CANTEENROLES,
  } = await findLoginInfoByLoginId(loginId);

  if (!user) {
    throw new UnauthorizedError("User not found");
  }

  return generateLoginResponse(user, CONSUMERROLES, CANTEENROLES);
};
