import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const asStringArray = (value) =>
  Array.isArray(value)
    ? value.filter((item) => typeof item === "string")
    : [];

const asCanteenRoles = (value) =>
  Array.isArray(value)
    ? value
        .filter(
          (role) =>
            role &&
            Number.isInteger(Number(role.CANTEENID)) &&
            Number(role.CANTEENID) > 0 &&
            typeof role.ROLECODE === "string"
        )
        .map((role) => ({
          CANTEENID: Number(role.CANTEENID),
          CANTEENNAME: role.CANTEENNAME,
          CANTEENCODE: role.CANTEENCODE,
          ROLECODE: role.ROLECODE,
          ROLENAME: role.ROLENAME,
          ISDEFAULT: Boolean(role.ISDEFAULT),
        }))
    : [];

/**
 * Express middleware that requires and verifies a Bearer JWT token.
 * Populates `req.user` with identity and normalized role claims on success,
 * or responds with HTTP 401 if the token is missing, invalid, or expired.
 *
 * @param {import("express").Request} req - Express request object.
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware callback.
 * @returns {import("express").Response|void} HTTP 401 JSON response on auth failure, otherwise delegates to `next`.
 */
export const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        SUCCESS: false,
        MESSAGE: "Authentication token missing",
        CORRELATION_ID: req.id || null,
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, env.JWT_SECRET);

    if (decoded.PURPOSE === "SSO_REGISTRATION") {
      return res.status(401).json({
        SUCCESS: false,
        MESSAGE: "Registration token cannot be used as a session token",
        CORRELATION_ID: req.id || null,
      });
    }

    req.user = {
      USERID: decoded.USERID,
      LOGINID: decoded.LOGINID,
      CUSTOMERID: decoded.CUSTOMERID || null,
      CTYPECODE: decoded.CTYPECODE || null,
      DEFAULTCANTEENID: decoded.DEFAULTCANTEENID ? Number(decoded.DEFAULTCANTEENID) : null,
      MUSTCHANGEPWD: Boolean(decoded.MUSTCHANGEPWD),
      SYSTEMROLES: asStringArray(decoded.SYSTEMROLES),
      CANTEENROLES: asCanteenRoles(decoded.CANTEENROLES),
    };

    const fullPath = `${req.baseUrl || ""}${req.path || ""}`.toLowerCase();
    const isPasswordChangeAllowedRoute =
      fullPath.endsWith("/auth/change-password") || fullPath.endsWith("/api/me") || fullPath === "/me";

    if (req.user.MUSTCHANGEPWD && !isPasswordChangeAllowedRoute) {
      return res.status(403).json({
        SUCCESS: false,
        MESSAGE: "Password change required before accessing this resource",
        PASSWORD_CHANGE_REQUIRED: true,
        CORRELATION_ID: req.id || null,
      });
    }

    next();
  } catch (error) {
    return res.status(401).json({
      SUCCESS: false,
      MESSAGE: "Invalid or expired token",
      CORRELATION_ID: req.id || null,
    });
  }
};

/**
 * Express middleware that optionally verifies a Bearer JWT token when present.
 * Populates `req.user` if a valid token is supplied and always proceeds to `next()`,
 * ignoring missing or invalid tokens.
 *
 * @param {import("express").Request} req - Express request object.
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware callback.
 * @returns {void}
 */
export const optionalAuthenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const decoded = jwt.verify(token, env.JWT_SECRET);
      if (decoded.PURPOSE !== "SSO_REGISTRATION") {
        req.user = {
          USERID: decoded.USERID,
          LOGINID: decoded.LOGINID,
          CUSTOMERID: decoded.CUSTOMERID || null,
          CTYPECODE: decoded.CTYPECODE || null,
          DEFAULTCANTEENID: decoded.DEFAULTCANTEENID ? Number(decoded.DEFAULTCANTEENID) : null,
          MUSTCHANGEPWD: Boolean(decoded.MUSTCHANGEPWD),
          SYSTEMROLES: asStringArray(decoded.SYSTEMROLES),
          CANTEENROLES: asCanteenRoles(decoded.CANTEENROLES),
        };
      }
    }
    next();
  } catch {
    next();
  }
};
