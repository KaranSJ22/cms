import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import {
  AppError,
  DatabaseError,
  BadRequestError,
  ConflictError,
} from "../../common/errors/appError.js";

const VALID_SP_NAME = /^[A-Za-z0-9_]+$/;
const SAFE_ODBC_PARAM_BYTES = 255;

let dbPool = null;

const getConnectionString = () => {
  const hostPart = env.DB_HOST
    ? `NetworkAddress=${env.DB_HOST},${env.DB_PORT || 5000};`
    : `servername=${env.DB_SERVER};`;
  return (
    `Driver={Adaptive Server Enterprise};` +
    hostPart +
    `Database=${env.DB_NAME};` +
    `Uid=${env.DB_USER};` +
    `Pwd=${env.DB_PASSWORD};`
  );
};

const normalizeParam = (val) => {
  if (val === undefined || val === null) return null;
  if (typeof val === "boolean") return val ? 1 : 0;
  return val;
};

/**
 * Formats a JS value as a validated T-SQL literal for parameterless EXEC fallback
 * when string/JSON payloads exceed Sybase ODBC SQLDescribeParam's 255-byte limit.
 */
const toSqlLiteral = (val) => {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number") {
    if (!Number.isFinite(val)) {
      throw new BadRequestError("Invalid numeric parameter");
    }
    return String(val);
  }
  if (typeof val === "boolean") return val ? "1" : "0";
  const str = String(val);
  if (str.includes("\0")) {
    throw new BadRequestError("Invalid NUL byte in database parameter");
  }
  return `'${str.replace(/'/g, "''")}'`;
};

const needsExecFallback = (params) =>
  params.some(
    (p) => typeof p === "string" && Buffer.byteLength(p, "utf8") > SAFE_ODBC_PARAM_BYTES
  );

const mapSybaseError = (procName, error) => {
  if (error instanceof AppError) {
    return error;
  }

  const sqlState = error?.state || error?.sqlState || error?.odbcErrors?.[0]?.state;
  const nativeCode = error?.odbcErrors?.[0]?.code;
  const rawMsg =
    error?.odbcErrors?.[0]?.message || error?.message || "Business logic rule violation";
  const cleanMsg = rawMsg.replace(/^(\[[^\]]+\])+\s*/g, "").trim();

  const isDupError =
    sqlState === "23000" ||
    nativeCode === 2601 ||
    nativeCode === 2627 ||
    error?.odbcErrors?.some((e) => e.state === "23000" || e.code === 2601 || e.code === 2627);

  if (isDupError) {
    const dupError = new ConflictError(cleanMsg || "Duplicate record");
    dupError.odbcErrors = error?.odbcErrors;
    return dupError;
  }

  const isUserError =
    sqlState === "45000" || (typeof nativeCode === "number" && nativeCode >= 20000);

  if (isUserError) {
    const opError = new BadRequestError(cleanMsg || "Business logic rule violation");
    opError.sqlState = "45000";
    opError.odbcErrors = error?.odbcErrors;
    return opError;
  }

  const dbError = new DatabaseError(
    `Database execution failed for ${procName}: ${error?.message || "Unknown ODBC error"}`
  );
  dbError.odbcErrors = error?.odbcErrors;
  return dbError;
};

/**
 * Initializes the Sybase ASE ODBC connection pool (singleton).
 *
 * @returns {Promise<any>} Active ODBC pool instance
 */
export const initDbPool = async () => {
  if (dbPool) return dbPool;
  try {
    const odbcModule = await import("odbc");
    const odbc = odbcModule.default || odbcModule;

    logger.info(
      { server: env.DB_SERVER, database: env.DB_NAME },
      "Initializing Sybase ASE ODBC connection pool..."
    );

    dbPool = await odbc.pool({
      connectionString: getConnectionString(),
      initialSize: env.DB_POOL_MIN || 2,
      maxSize: env.DB_POOL_MAX || 25,
      connectionTimeout: 10,
    });

    logger.info("Sybase ASE ODBC connection pool initialized successfully.");
    return dbPool;
  } catch (error) {
    logger.fatal({ err: error }, "Failed to initialize Sybase ODBC connection pool");
    await closePool();
    throw new DatabaseError("Database pool initialization failed");
  }
};

/**
 * Verifies Sybase ASE connectivity on startup via `SELECT 1`.
 *
 * @returns {Promise<{ RESULT: number }>} Connectivity status object
 */
export const testDbConnection = async () => {
  const activePool = await initDbPool();
  const conn = await activePool.connect();
  try {
    await conn.query("SELECT 1 AS RESULT");
    logger.info({ DB: env.DB_NAME }, "Sybase ASE connection successful");
    return { RESULT: 1 };
  } finally {
    await conn.close();
  }
};

/**
 * Gracefully closes the Sybase ASE ODBC connection pool.
 *
 * @returns {Promise<void>}
 */
export const closePool = async () => {
  if (!dbPool) return;
  try {
    await dbPool.close();
    dbPool = null;
    logger.info("Sybase ODBC connection pool closed successfully.");
  } catch (error) {
    logger.error({ err: error }, "Error closing Sybase connection pool");
  }
};

const executeOnConnection = async (connection, cleanName, boundParams) => {
  if (needsExecFallback(boundParams)) {
    const literalArgs = boundParams.map(toSqlLiteral).join(", ");
    const execSql = literalArgs ? `EXEC dbo.${cleanName} ${literalArgs}` : `EXEC dbo.${cleanName}`;
    return await connection.query(execSql);
  }

  const placeholders = boundParams.map(() => "?").join(", ");
  const callSql = `{CALL dbo.${cleanName}(${placeholders})}`;
  try {
    return await connection.query(callSql, boundParams);
  } catch (err) {
    if (String(err?.message || "").includes("Error getting information about parameters")) {
      const literalArgs = boundParams.map(toSqlLiteral).join(", ");
      const execSql = literalArgs ? `EXEC dbo.${cleanName} ${literalArgs}` : `EXEC dbo.${cleanName}`;
      return await connection.query(execSql);
    }
    throw err;
  }
};

const sanitizeValue = (val) =>
  typeof val === "bigint"
    ? Number.isSafeInteger(Number(val))
      ? Number(val)
      : val.toString()
    : val;

const sanitizeRows = (rows) => {
  if (!Array.isArray(rows)) return rows;
  for (let i = 0; i < rows.length; i += 1) {
    const item = rows[i];
    if (Array.isArray(item)) {
      sanitizeRows(item);
    } else if (item && typeof item === "object") {
      for (const key of Object.keys(item)) {
        item[key] = sanitizeValue(item[key]);
      }
    }
  }
  return rows;
};

const normalizeResultSets = (rawResult) => {
  const rows = sanitizeRows(Array.isArray(rawResult) ? rawResult : []);
  const dataSets = rows.length > 0 && Array.isArray(rows[0]) ? rows : [rows];
  return {
    firstRow: dataSets[0]?.[0] || null,
    firstSet: dataSets[0] || [],
    allSets: dataSets,
    raw: rawResult,
  };
};

/**
 * Executes a Sybase ASE stored procedure with unified `{ firstRow, firstSet, allSets, raw }` shape.
 *
 * @param {string} spName - Stored procedure name (with or without `dbo.` prefix)
 * @param {Array<any>|object} [params=[]] - Ordered parameters (or object whose values map in order)
 * @param {object|null} [executor=null] - Optional connection or scope from `withConnection`/`withTransaction`
 * @returns {Promise<{ firstRow: any, firstSet: any[], allSets: any[][], raw: any }>} Normalized SP result sets
 */
export async function callSP(spName, params = [], executor = null) {
  const cleanName = String(spName || "").replace(/^dbo\./i, "").trim();
  if (!VALID_SP_NAME.test(cleanName)) {
    throw new DatabaseError(`Invalid stored procedure name: ${spName}`);
  }

  const boundParams = (Array.isArray(params) ? params : Object.values(params || {})).map(
    normalizeParam
  );

  const externalConn = executor?.__connection || (typeof executor?.query === "function" ? executor : null);
  let connection = externalConn;

  try {
    if (!connection) {
      const activePool = await initDbPool();
      connection = await activePool.connect();
    }

    const rawResult = await executeOnConnection(connection, cleanName, boundParams);
    return normalizeResultSets(rawResult);
  } catch (error) {
    logger.error({ procName: cleanName, err: error }, "Sybase stored procedure execution error");
    throw mapSybaseError(cleanName, error);
  } finally {
    if (!externalConn && connection) {
      try {
        await connection.close();
      } catch (closeErr) {
        logger.warn({ err: closeErr }, "Error releasing Sybase connection to pool");
      }
    }
  }
}

const createConnectionScope = (conn) => ({
  __connection: conn,
  callSP: (spName, params = []) => callSP(spName, params, conn),
  query: (...args) => conn.query(...args),
});

/**
 * Borrows a single Sybase connection for sequential multi-SP reads.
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

  const activePool = await initDbPool();
  const conn = await activePool.connect();
  try {
    return await callback(createConnectionScope(conn));
  } finally {
    try {
      await conn.close();
    } catch (closeErr) {
      logger.warn({ err: closeErr }, "Error closing Sybase connection in withConnection");
    }
  }
}

/**
 * Executes an async callback inside a Sybase ASE transaction (`COMMIT` on success, `ROLLBACK` on error).
 *
 * @param {(scope: { callSP: Function, query: Function }) => Promise<any>} callback - Transactional callback receiving a connection scope
 * @returns {Promise<any>} Result returned by `callback`
 */
export async function withTransaction(callback) {
  const activePool = await initDbPool();
  const conn = await activePool.connect();
  try {
    // ODBC beginTransaction enables chained mode, which ASE rejects for our unchained procedures (7713).
    await conn.query("BEGIN TRANSACTION");
    const result = await callback(createConnectionScope(conn));
    await conn.query("COMMIT TRANSACTION");
    return result;
  } catch (err) {
    try {
      await conn.query("IF @@trancount > 0 ROLLBACK TRANSACTION");
    } catch (rbErr) {
      // Internal SP ROLLBACK resets @@trancount to 0 in ASE; preserve original error
      logger.warn({ err: rbErr }, "Sybase rollback warning (transaction may already be rolled back)");
    }
    throw err;
  } finally {
    try {
      await conn.close();
    } catch (closeErr) {
      logger.warn({ err: closeErr }, "Error closing Sybase connection in withTransaction");
    }
  }
}

export const pool = {
  query: async (sql, params = []) => {
    const match = String(sql).match(/CALL\s+([A-Za-z0-9_]+)/i);
    if (match) {
      const { allSets } = await callSP(match[1], params);
      return [allSets, null];
    }
    const activePool = await initDbPool();
    const conn = await activePool.connect();
    try {
      const res = sanitizeRows(await conn.query(sql, params));
      if (/^\s*INSERT\b/i.test(sql) && Array.isArray(res)) {
        try {
          const idRows = sanitizeRows(await conn.query("SELECT @@IDENTITY AS insertId"));
          if (idRows?.[0]?.insertId != null) {
            res.insertId = Number(idRows[0].insertId);
          }
        } catch {
          // Ignore if statement did not affect an IDENTITY column
        }
      }
      return [res, null];
    } finally {
      await conn.close();
    }
  },
  end: closePool,
};
