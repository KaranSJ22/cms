import { logger } from "../utils/logger.js";

/**
 * Global Express error-handling middleware.
 * Delegates to Express if headers were already sent, distinguishes operational errors
 * (including MySQL `ER_SIGNAL_EXCEPTION`, `sqlState === '45000'`, and `ER_DUP_ENTRY`)
 * from unexpected errors, logs structured context, and returns a JSON error payload.
 *
 * @param {Error & { statusCode?: number, isOperational?: boolean, code?: string, sqlState?: string }} err - Thrown or forwarded error.
 * @param {import("express").Request} req - Express request object.
 * @param {import("express").Response} res - Express response object.
 * @param {import("express").NextFunction} next - Express next middleware callback.
 * @returns {import("express").Response|void} JSON error response or delegation to `next(err)`.
 */
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const isOperational = err.isOperational || err.code === 'ER_SIGNAL_EXCEPTION' || err.sqlState === '45000' || err.code === 'ER_DUP_ENTRY' || (err.statusCode && err.statusCode < 500);
  
  let statusCode = err.statusCode || (isOperational ? 400 : 500);
  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
  }

  const logPayload = {
    CORRELATION_ID: req.id || null,
    LOGINID:
      req.user?.LOGINID ||
      req.body?.PIDENTIFIER ||
      req.body?.PLOGINID ||
      req.body?.LOGINID ||
      req.params?.identifier ||
      req.query?.loginId ||
      null,
    CUSTOMER_ID:
      req.user?.CUSTOMERID ||
      req.body?.CUSTOMERID ||
      req.body?.PCUSTOMERID ||
      req.query?.customerId ||
      req.params?.customerId ||
      null,
    KIOSK_ID: req.kiosk?.kioskId || null,
    DEVICE_CODE: req.kiosk?.deviceCode || null,
    err: isOperational ? { message: err.message, name: err.name } : err,
    METHOD: req.method,
    URL: req.originalUrl,
  };

  if (isOperational) {
    logger.warn(logPayload, "Operational application error");
  } else {
    logger.error(logPayload, "Unhandled application error");
  }

  // Hide stack traces and genericize message in production for 500 errors
  const isProd = process.env.NODE_ENV === 'production';
  const message = isOperational ? err.message : (isProd ? "Internal server error" : err.message);

  return res.status(statusCode).json({
    SUCCESS: false,
    MESSAGE: message || "Business logic error",
    CORRELATION_ID: req.id || null,
  });
};