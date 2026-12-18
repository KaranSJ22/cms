import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ForbiddenError, UnauthorizedError } from "../common/errors/appError.js";

/** Requires a short-lived, customer-scoped session issued by self-service kiosk authentication. */
export const requireKioskCustomerSession = (req, res, next) => {
  try {
    const token = req.get("x-kiosk-customer-session");
    if (!token) throw new UnauthorizedError("Kiosk customer sign-in is required");

    const claims = jwt.verify(token, env.JWT_SECRET);
    if (claims.PURPOSE !== "KIOSK_CUSTOMER" || !claims.CUSTOMERID) {
      throw new UnauthorizedError("Invalid kiosk customer session");
    }
    if (!req.kiosk || Number(claims.KIOSKID) !== Number(req.kiosk.kioskId)) {
      throw new ForbiddenError("This customer session belongs to another kiosk");
    }

    req.kioskCustomer = {
      USERID: claims.USERID ? Number(claims.USERID) : null,
      CUSTOMERID: Number(claims.CUSTOMERID),
      CTYPECODE: String(claims.CTYPECODE || "").toUpperCase(),
      AUTHMETHOD: claims.AUTHMETHOD,
      KIOSKID: Number(claims.KIOSKID),
    };
    next();
  } catch (error) {
    if (error instanceof UnauthorizedError || error instanceof ForbiddenError) return next(error);
    return next(new UnauthorizedError("Kiosk customer session is invalid or expired"));
  }
};
