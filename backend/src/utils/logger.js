import fs from "fs";
import pino from "pino";
import * as rfs from "rotating-file-stream";
import { env } from "../config/env.js";

// Check if running in development (terminal logs) vs production/start (file logs in cms/logs)
const isDev =
  process.env.npm_lifecycle_event === "dev" ||
  Boolean(process.env.NODEMON);

const isProduction =
  env.NODE_ENV === "production" ||
  process.env.npm_lifecycle_event === "start" ||
  !isDev;

let logStream = null;

if (isProduction) {
  const logDir = env.LOG_DIR;
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }

  // Daily rotated filename generator
  const filenameGenerator = (time, index) => {
    if (!time) return "cms-app.log";
    const year = time.getFullYear();
    const month = String(time.getMonth() + 1).padStart(2, "0");
    const day = String(time.getDate()).padStart(2, "0");
    return `cms-app-${year}-${month}-${day}${index ? `-${index}` : ""}.log`;
  };

  logStream = rfs.createStream(filenameGenerator, {
    interval: "1d", // rotate daily
    maxFiles: env.LOG_RETENTION_DAYS || 30, // keep at most 30 days (1 month max)
    path: logDir,
    compress: "gzip", // compress older archives to save disk space
  });

  logStream.on("error", (err) => {
    console.error("Logger file stream error:", err);
  });
}

/**
 * Application Pino logger instance with sensitive header/body redaction.
 * Uses `pino-pretty` in development and daily gzip-rotated file streams in production.
 *
 * @type {import("pino").Logger}
 */
export const logger = pino(
  {
    level: env.LOG_LEVEL || "info",

    transport: !isProduction
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:standard",
            ignore: "pid,hostname",
          },
        }
      : undefined,

    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "body.PASSWORD",
        "body.CURRENT_PASSWORD",
        "body.OLD_PASSWORD",
        "body.NEW_PASSWORD",
        "body.PASSWORDHASH",
        "body.token",
        "body.SSO_TOKEN",
        "body.REGISTRATION_TOKEN",
        "body.accessToken",
      ],
      censor: "[REDACTED]",
    },
  },
  isProduction ? logStream : undefined
);

/**
 * Rotating file stream used by {@link logger} in production, or `null` in development.
 *
 * @type {import("rotating-file-stream").RotatingFileStream|null}
 */
export { logStream };
