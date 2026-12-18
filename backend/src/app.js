import { env } from "./config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import apiRoutes from "./routes/index.routes.js";

import { testDbConnection } from "./db/connection.js";
import { requestLogger } from "./middlewares/requestLogger.middleware.js";
import { errorHandler } from "./middlewares/error.middleware.js";
import { detectKiosk } from "./middlewares/kioskDevice.middleware.js";
import { ForbiddenError } from "./common/errors/appError.js";

/**
 * Configured Express application instance for the Canteen Management System (CMS) API.
 * Wires proxy trust, Helmet security headers, CORS policy, structured request logging,
 * body parsers, optional kiosk detection, login rate limiting, non-production Swagger UI,
 * health probes, `/api` routes, 404 fallback, and global error handling.
 *
 * @type {import("express").Express}
 */
const app = express();

app.set("trust proxy", env.TRUST_PROXY);

app.use(helmet());

const DEV_ORIGINS = [
  "http://localhost",
  "http://127.0.0.1",
  "http://localhost:80",
  "http://127.0.0.1:80",
  "http://localhost:3000",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:4173",
];

const LAN_ORIGIN_REGEX =
  /^https?:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

const configuredOrigins = (env.FRONTEND_URL || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowedOrigins = new Set([
  ...configuredOrigins,
  ...(env.NODE_ENV !== "production" ? DEV_ORIGINS : []),
]);

const isOriginAllowed = (origin) =>
  !origin ||
  allowedOrigins.has(origin) ||
  (env.NODE_ENV === "development" && LAN_ORIGIN_REGEX.test(origin));

app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        return callback(null, true);
      }
      return callback(new ForbiddenError(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Correlation-ID",
      "X-Request-ID",
      "X-Canteen-ID",
      "x-canteen-id",
    ],
    exposedHeaders: ["X-Correlation-ID", "X-Canteen-ID"],
  })
);

app.use(requestLogger);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(detectKiosk);

app.use(
  "/api/auth/login",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      return res.status(429).json({
        SUCCESS: false,
        MESSAGE: "Too many login attempts. Please try again later.",
        CORRELATION_ID: req.id || null,
      });
    },
  })
);

if (env.NODE_ENV !== "production") {
  const [{ default: swaggerUi }, { swaggerSpec }] = await Promise.all([
    import("swagger-ui-express"),
    import("./config/swagger.config.js"),
  ]);

  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get("/api-docs.json", (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.json(swaggerSpec);
  });
}

app.get("/health", (req, res) => {
  return res.status(200).json({
    SUCCESS: true,
    MESSAGE: "CMS backend is running",
    ENVIRONMENT: env.NODE_ENV,
  });
});

app.get("/health/db", async (req, res, next) => {
  try {
    const result = await testDbConnection();

    return res.status(200).json({
      SUCCESS: true,
      MESSAGE: "Database connection successful",
      DATA: result,
    });
  } catch (error) {
    next(error);
  }
});


app.use("/api", apiRoutes);

app.use((req, res) => {
  return res.status(404).json({
    SUCCESS: false,
    MESSAGE: "Route not found",
    CORRELATION_ID: req.id || null,
  });
});

app.use(errorHandler);

/**
 * Default Express application export.
 *
 * @type {import("express").Express}
 */
export default app;