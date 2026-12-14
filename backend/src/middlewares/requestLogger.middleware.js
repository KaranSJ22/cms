import crypto from "crypto";
import pinoHttp from "pino-http";
import { logger } from "../utils/logger.js";
import { getClientIp } from "./kioskDevice.middleware.js";

const requestStaticProps = new WeakMap();

const getStaticRequestProps = (req) => {
  let cached = requestStaticProps.get(req);
  if (!cached) {
    cached = {
      CORRELATION_ID: req.id,
      CLIENT_IP: getClientIp(req) || null,
    };
    requestStaticProps.set(req, cached);
  }
  return cached;
};

const getDynamicRequestProps = (req) => {
  const loginId =
    req.user?.LOGINID ||
    req.body?.PIDENTIFIER ||
    req.body?.PLOGINID ||
    req.body?.LOGINID ||
    req.query?.loginId ||
    req.params?.identifier ||
    null;

  const customerId =
    req.user?.CUSTOMERID ||
    req.body?.CUSTOMERID ||
    req.body?.PCUSTOMERID ||
    req.query?.customerId ||
    req.params?.customerId ||
    null;

  const userId =
    req.user?.USERID ||
    req.body?.USERID ||
    req.body?.PUSERID ||
    null;

  return {
    KIOSK_ID: req.kiosk?.kioskId || null,
    DEVICE_CODE: req.kiosk?.deviceCode || null,
    CANTEEN_ID: req.kiosk?.canteenId || req.query?.canteenId || null,
    USERID: userId,
    CUSTOMER_ID: customerId,
    LOGINID: loginId,
  };
};

/**
 * Creates a `pino-http` middleware configured with correlation ID propagation,
 * request/response serializers, status-based log levels, and CMS context fields.
 *
 * @param {import("pino").Logger} [targetLogger=logger] - Pino logger instance to bind.
 * @returns {import("pino-http").HttpLogger} Configured HTTP request logger middleware.
 */
export const createRequestLogger = (targetLogger = logger) =>
  pinoHttp({
    logger: targetLogger,

    genReqId: (req, res) => {
      const existing =
        req.headers["x-correlation-id"] ||
        req.headers["x-request-id"];
      const id = existing ? String(existing).trim() : `cms-${crypto.randomUUID()}`;
      res.setHeader("X-Correlation-ID", id);
      return id;
    },

    serializers: {
      req: (req) => ({
        id: req.id,
        method: req.method,
        url: req.url,
      }),
      res: (res) => ({
        statusCode: res.statusCode,
      }),
      err: pinoHttp.stdSerializers.err,
    },

    customLogLevel: (req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },

    // Keep customProps immutable across the request lifecycle so pino-http does not
    // create a second child logger (which duplicates keys like CLIENT_IP in the JSON output).
    customProps: (req) => getStaticRequestProps(req),

    customSuccessObject: (req, res, val) => ({
      ...val,
      ...getDynamicRequestProps(req),
    }),

    customErrorObject: (req, res, error, val) => ({
      ...val,
      ...getDynamicRequestProps(req),
    }),
  });

/**
 * Default `pino-http` request logging middleware bound to the application logger.
 *
 * @type {import("pino-http").HttpLogger}
 */
export const requestLogger = createRequestLogger();
