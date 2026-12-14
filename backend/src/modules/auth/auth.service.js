import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import { env } from "../../config/env.js";
import { findLoginInfoByLoginId, findLoginInfoByRfid, updateUserDefaultCanteen } from "./auth.repository.js";
import { decryptToken } from "../../utils/ssoCrypto.js";
import { UnauthorizedError } from "../../common/errors/appError.js";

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

  const tokenPayload = {
    USERID: user.USERID,
    LOGINID: user.LOGINID,
    CUSTOMERID: user.CUSTOMERID || null,
    CTYPECODE: user.CTYPECODE || null,
    DEFAULTCANTEENID: defaultCanteenId,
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

    USER: {
      USERID: user.USERID,
      LOGINID: user.LOGINID,
      FULLNAME: user.FULLNAME,
      EMAIL: user.EMAIL,
      MOBILENO: user.MOBILENO,
      AUTHPROV: user.AUTHPROV,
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
 * Authenticates a user using an encrypted SSO token and issues a JWT session payload.
 *
 * @param {object} params - SSO payload
 * @param {string} [params.token] - Encrypted SSO token
 * @param {string} [params.SSO_TOKEN] - Alternate encrypted SSO token field
 * @returns {Promise<{TOKEN: string, USER: object, CUSTOMER: object|null}>} Signed JWT token, user profile, and optional customer summary
 */
export const ssoLoginUser = async ({ token, SSO_TOKEN }) => {
  const effectiveToken = token || SSO_TOKEN;
  let rawToken;
  try {
    rawToken = decryptToken(effectiveToken);
  } catch (err) {
    throw new UnauthorizedError("Invalid SSO token");
  }

  const parts = rawToken.split(":");
  if (parts.length !== 2) {
    throw new UnauthorizedError("Malformed SSO token");
  }

  const [username, expiryStr] = parts;
  const expiry = parseInt(expiryStr, 10);

  if (isNaN(expiry) || Date.now() > expiry) {
    throw new UnauthorizedError("SSO token expired");
  }

  const {
    USER: user,
    CONSUMERROLES,
    CANTEENROLES,
  } = await findLoginInfoByLoginId(username);

  if (!user) {
    throw new UnauthorizedError("User not found via SSO");
  }

  return generateLoginResponse(user, CONSUMERROLES, CANTEENROLES);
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
