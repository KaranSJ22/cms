import { randomUUID } from "node:crypto";
import { UnauthorizedError } from "../../common/errors/appError.js";

const IDLE_TIMEOUT_MS = 2 * 60 * 1000;
const MAX_SESSION_AGE_MS = 4 * 60 * 1000;
const sessions = new Map();

export const createCustomerSession = (profile, centralToken = null) => {
  const customer = profile?.customer;
  if (!customer?.customerId) throw new UnauthorizedError("Verified customer profile is missing");

  const now = Date.now();
  for (const [id, current] of sessions) {
    if (current.expiresAt <= now || current.absoluteExpiresAt <= now) sessions.delete(id);
  }
  const token = randomUUID();
  const session = {
    token,
    centralToken: centralToken || null,
    customer: {
      customerId: Number(customer.customerId),
      userId: customer.userId ? Number(customer.userId) : null,
      ctypeCode: String(customer.customerTypeCode || "").trim().toUpperCase(),
    },
    expiresAt: now + IDLE_TIMEOUT_MS,
    absoluteExpiresAt: now + MAX_SESSION_AGE_MS,
  };
  sessions.set(token, session);
  return { ...profile, KIOSK_CUSTOMER_SESSION: token };
};

export const requireCustomerSession = (req, res, next) => {
  const token = req.get("x-kiosk-customer-session") || "";
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now() || session.absoluteExpiresAt <= Date.now()) {
    sessions.delete(token);
    return next(new UnauthorizedError("Kiosk customer session is missing or expired"));
  }

  session.expiresAt = Date.now() + IDLE_TIMEOUT_MS;
  req.kioskCustomerSession = session;
  next();
};

export const endCustomerSession = (token) => sessions.delete(String(token || ""));
