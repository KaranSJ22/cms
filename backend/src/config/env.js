import dotenv from "dotenv";
import path from "path";

dotenv.config();

const defaultLogDir =
  path.basename(process.cwd()) === "backend"
    ? path.resolve(process.cwd(), "../logs")
    : path.resolve(process.cwd(), "logs");

export const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT) || 8080,
  FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:3000",
  LOG_LEVEL: process.env.LOG_LEVEL || "info",
  LOG_DIR: process.env.LOG_DIR ? path.resolve(process.env.LOG_DIR) : defaultLogDir,
  LOG_RETENTION_DAYS: Number(process.env.LOG_RETENTION_DAYS) || 30,

  DB_HOST: process.env.DB_HOST || "localhost",
  DB_PORT: Number(process.env.DB_PORT) || 3306,
  DB_USER: process.env.DB_USER || "root",
  DB_PASSWORD: process.env.DB_PASSWORD || "",
  DB_NAME: process.env.DB_NAME || "CMS_DB",
  DB_SSL: process.env.DB_SSL === "true",
  DB_CONNECTION_LIMIT: Number(process.env.DB_CONNECTION_LIMIT) || 25,

  JWT_SECRET: process.env.JWT_SECRET || "cms_default_jwt_secret_key_change_in_production",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "8h",
  SSO_SECRET_KEY: process.env.SSO_SECRET_KEY || "0123456789abcdef",
};