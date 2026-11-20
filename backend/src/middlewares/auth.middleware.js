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

    req.user = {
      USERID: decoded.USERID,
      LOGINID: decoded.LOGINID,
      CUSTOMERID: decoded.CUSTOMERID || null,
      CTYPECODE: decoded.CTYPECODE || null,
      DEFAULTCANTEENID: decoded.DEFAULTCANTEENID ? Number(decoded.DEFAULTCANTEENID) : null,
      SYSTEMROLES: asStringArray(decoded.SYSTEMROLES),
      CANTEENROLES: asCanteenRoles(decoded.CANTEENROLES),
    };

    next();
  } catch (error) {
    return res.status(401).json({
      SUCCESS: false,
      MESSAGE: "Invalid or expired token",
      CORRELATION_ID: req.id || null,
    });
  }
};

export const optionalAuthenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const decoded = jwt.verify(token, env.JWT_SECRET);
      req.user = {
        USERID: decoded.USERID,
        LOGINID: decoded.LOGINID,
        CUSTOMERID: decoded.CUSTOMERID || null,
        CTYPECODE: decoded.CTYPECODE || null,
        DEFAULTCANTEENID: decoded.DEFAULTCANTEENID ? Number(decoded.DEFAULTCANTEENID) : null,
        SYSTEMROLES: asStringArray(decoded.SYSTEMROLES),
        CANTEENROLES: asCanteenRoles(decoded.CANTEENROLES),
      };
    }
    next();
  } catch {
    next();
  }
};
