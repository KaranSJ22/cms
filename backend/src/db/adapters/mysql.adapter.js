import mysql from "mysql2/promise";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { DatabaseError } from "../../common/errors/appError.js";

const VALID_SP_NAME = /^[A-Za-z0-9_]+$/;

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: env.DB_CONNECTION_LIMIT || 25,
  queueLimit: 0,
  dateStrings: true,
  timezone: "+05:30",
  charset: "utf8mb4",
  ssl: env.DB_SSL ? { rejectUnauthorized: false } : undefined,
});

pool.on("error", (err) => {
  logger.error({ err }, "Unexpected error on idle MySQL connection in pool");
});

/**
 * Returns the initialized MySQL connection pool.
 *
 * @returns {Promise<import("mysql2/promise").Pool>} Active MySQL pool
 */
export const initDbPool = async () => pool;

/**
 * Verifies MySQL connectivity on startup using `ping()` or `CMSPING()`.
 *
 * @returns {Promise<{ RESULT: number }>} Connectivity status object
 */
export const testDbConnection = async () => {
  try {
    const conn = await pool.getConnection();
    try {
      if (typeof conn.ping === "function") {
        await conn.ping();
      } else {
        await conn.query("CALL CMSPING()");
      }
      logger.info({ DB: env.DB_NAME }, "MySQL connection successful");
      return { RESULT: 1 };
    } finally {
      conn.release();
    }
  } catch (error) {
    logger.error({ err: error }, "MySQL connection failed");
    throw error;
  }
};

/**
 * Gracefully closes all connections in the MySQL pool.
 *
 * @returns {Promise<void>}
 */
export const closePool = async () => {
  await pool.end();
};

const resolveExecutor = (executor) => {
  if (!executor) return pool;
  if (executor.__connection) return executor.__connection;
  return executor;
};

/**
 * Executes MySQL Stored Procedures and unwraps result sets cleanly.
 *
 * @param {string} spName - Stored procedure name (e.g. 'CMSGETBOOK')
 * @param {Array} [params=[]] - Ordered parameters bound to placeholders
 * @param {object} [executor=pool] - Optional pool, connection, or scope from withConnection/withTransaction
 * @returns {Promise<{ firstRow: any, firstSet: any[], allSets: any[][], raw: any[] }>}
 */
export async function callSP(spName, params = [], executor = pool) {
  if (!VALID_SP_NAME.test(spName || "")) {
    throw new DatabaseError(`Invalid stored procedure name: ${spName}`);
  }

  const boundParams = Array.isArray(params)
    ? params.map((p) => (p === undefined ? null : p))
    : [];
  const placeholders = boundParams.map(() => "?").join(", ");
  const target = resolveExecutor(executor);

  const [resultSets] = await target.query(
    `CALL ${spName}(${placeholders})`,
    boundParams
  );

  // Filter to array result sets (strips trailing OkPacket cleanly for 0..N result sets)
  const dataSets = Array.isArray(resultSets)
    ? resultSets.filter((set) => Array.isArray(set))
    : [];

  return {
    firstRow: dataSets[0]?.[0] || null,
    firstSet: dataSets[0] || [],
    allSets: dataSets,
    raw: resultSets,
  };
}

const createConnectionScope = (conn) => ({
  __connection: conn,
  callSP: (spName, params = []) => callSP(spName, params, conn),
  query: (...args) => conn.query(...args),
});

/**
 * Borrows a single MySQL connection for sequential multi-SP reads.
 * Reuses an existing scope when already inside `withConnection` or `withTransaction`.
 *
 * @param {(scope: { callSP: Function, query: Function }) => Promise<any>} callback - Async callback receiving a connection scope
 * @param {object|null} [externalScope=null] - Existing scope or raw connection to reuse
 * @returns {Promise<any>} Result returned by `callback`
 */
export async function withConnection(callback, externalScope = null) {
  if (externalScope && typeof externalScope.callSP === "function") {
    return await callback(externalScope);
  }
  if (externalScope && typeof externalScope.query === "function") {
    return await callback(createConnectionScope(externalScope));
  }

  const conn = await pool.getConnection();
  try {
    return await callback(createConnectionScope(conn));
  } finally {
    conn.release();
  }
}

/**
 * Executes an async callback inside a MySQL transaction.
 *
 * @param {(scope: { callSP: Function, query: Function }) => Promise<any>} callback - Transactional callback receiving a connection scope
 * @returns {Promise<any>} Result returned by `callback`
 */
export async function withTransaction(callback) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(createConnectionScope(conn));
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
