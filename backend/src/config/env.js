import dotenv from "dotenv";
import path from "path";

dotenv.config();


const defaultLogDir =
  path.basename(process.cwd()) === "backend"
    ? path.resolve(process.cwd(), "../logs")
    : path.resolve(process.cwd(), "logs");

/**
 * Normalized application environment configuration loaded from `.env` with defaults.
 *
 * @type {{
 *   NODE_ENV: string,
 *   PORT: number,
 *   FRONTEND_URL: string,
 *   LOG_LEVEL: string,
 *   LOG_DIR: string,
 *   LOG_RETENTION_DAYS: number,
 *   DB_DIALECT: string,
 *   DB_HOST: string,
 *   DB_PORT: number,
 *   DB_SERVER: string,
 *   DB_USER: string,
 *   DB_PASSWORD: string,
 *   DB_NAME: string,
 *   DB_SSL: boolean,
 *   DB_CONNECTION_LIMIT: number,
 *   DB_POOL_MIN: number,
 *   DB_POOL_MAX: number,
 *   JWT_SECRET: string,
 *   JWT_EXPIRES_IN: string,
 *   SSO_SECRET_KEY: string | undefined,
 *   DEFAULT_TEMP_PASSWORD: string,
 *   CLIENT_RESET_PWD_SP: string
 * }}
 */
export const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT) || 8080,
  FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:3000",
  LOG_LEVEL: process.env.LOG_LEVEL || "info",
  LOG_DIR: process.env.LOG_DIR ? path.resolve(process.env.LOG_DIR) : defaultLogDir,
  LOG_RETENTION_DAYS: Number(process.env.LOG_RETENTION_DAYS) || 30,

  DB_DIALECT: (process.env.DB_DIALECT || "mysql").toLowerCase(),
  DB_HOST: process.env.DB_HOST || "localhost",
  DB_PORT: Number(process.env.DB_PORT) || ((process.env.DB_DIALECT || "").toLowerCase() === "sybase" ? 5000 : 3306),
  DB_SERVER: process.env.DB_SERVER || process.env.DB_HOST || "localhost",
  DB_USER: process.env.DB_USER || "root",
  DB_PASSWORD: process.env.DB_PASSWORD || "",
  DB_NAME: process.env.DB_NAME || "cowaa",
  DB_SSL: process.env.DB_SSL === "true",
  DB_CONNECTION_LIMIT: Number(process.env.DB_CONNECTION_LIMIT) || 25,
  DB_POOL_MIN: Number(process.env.DB_POOL_MIN) || 2,
  DB_POOL_MAX: Number(process.env.DB_POOL_MAX) || Number(process.env.DB_CONNECTION_LIMIT) || 25,

  JWT_SECRET: process.env.JWT_SECRET || "cms_default_jwt_secret_key_change_in_production",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "5m",
  KIOSK_CUSTOMER_SESSION_EXPIRES_IN: process.env.KIOSK_CUSTOMER_SESSION_EXPIRES_IN || "5m",
  SSO_SECRET_KEY: process.env.SSO_SECRET_KEY,
  DEFAULT_TEMP_PASSWORD: process.env.DEFAULT_TEMP_PASSWORD || "Welcome@123",
  CLIENT_RESET_PWD_SP: process.env.CLIENT_RESET_PWD_SP || "",
  TRUST_PROXY: process.env.TRUST_PROXY ?? "loopback",
  NOSHOW_SWEEP_ENABLED: process.env.NOSHOW_SWEEP_ENABLED !== "false",
  NOSHOW_SWEEP_TIME_IST: process.env.NOSHOW_SWEEP_TIME_IST || "00:15",
  NOSHOW_SWEEP_USER_ID: Number(process.env.NOSHOW_SWEEP_USER_ID) || 1,
};
