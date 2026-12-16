import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

let dbInstance = null;
const statementCache = new Map();

export const getDb = () => {
  if (dbInstance) return dbInstance;

  const dbDir = path.dirname(path.resolve(env.DB_PATH));
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
    logger.info({ dbDir }, "Created SQLite storage directory");
  }

  const dbPath = path.resolve(env.DB_PATH);
  dbInstance = new Database(dbPath, {
    verbose: env.NODE_ENV === "development" ? (msg) => logger.debug({ sqlite: msg }) : undefined,
  });

  // Performance pragmas calibrated for edge hardware (8GB RAM / 32GB Flash)
  dbInstance.pragma("journal_mode = WAL");
  dbInstance.pragma("synchronous = NORMAL");
  dbInstance.pragma("foreign_keys = ON");
  dbInstance.pragma("busy_timeout = 5000");
  dbInstance.pragma("temp_store = MEMORY");         // Zero temp writes to 32GB flash drive
  dbInstance.pragma("mmap_size = 536870912");        // 512MB Memory-mapped I/O (utilizing 8GB RAM)
  dbInstance.pragma("cache_size = -131072");         // 128MB RAM SQLite page cache

  // Intercept prepare to transparently cache compiled VDBE bytecode across all repositories
  const originalPrepare = dbInstance.prepare.bind(dbInstance);
  dbInstance.prepare = (sql) => {
    let stmt = statementCache.get(sql);
    if (!stmt) {
      stmt = originalPrepare(sql);
      statementCache.set(sql, stmt);
    }
    return stmt;
  };

  logger.info({ dbPath }, "SQLite database connected in WAL mode with 128MB RAM cache and 512MB MMAP");
  return dbInstance;
};

/**
 * Returns a prepared statement, caching compiled VDBE bytecode to eliminate AST reparsing
 */
export const prepare = (sql) => {
  const db = getDb();
  let stmt = statementCache.get(sql);
  if (!stmt) {
    stmt = db.prepare(sql);
    statementCache.set(sql, stmt);
  }
  return stmt;
};

/**
 * Executes a callback within a managed SQLite transaction.
 * Automatically commits on return or rolls back on exception.
 */
export const withTransaction = (callback) => {
  const db = getDb();
  const tx = db.transaction((...args) => callback(db, ...args));
  return tx.immediate();
};

/**
 * Gracefully flushes WAL buffers and closes SQLite connection.
 */
export const closeDb = () => {
  if (dbInstance) {
    try {
      statementCache.clear();
      dbInstance.pragma("wal_checkpoint(TRUNCATE)");
      dbInstance.close();
      logger.info("SQLite database connection closed cleanly");
    } catch (err) {
      logger.error({ err }, "Error closing SQLite database");
    } finally {
      statementCache.clear();
      dbInstance = null;
    }
  }
};
