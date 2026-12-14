import { env } from "../config/env.js";
import * as mysqlAdapter from "./adapters/mysql.adapter.js";
import * as sybaseAdapter from "./adapters/sybase.adapter.js";

const adapter = env.DB_DIALECT === "sybase" ? sybaseAdapter : mysqlAdapter;

/**
 * Raw adapter pool/query handle exported for CLI scripts and test fixtures.
 * Production repositories must use {@link callSP}, {@link withConnection}, or {@link withTransaction}.
 */
export const pool = adapter.pool;

/**
 * Initializes and returns the configured database connection pool.
 *
 * @returns {Promise<any>} Active connection pool instance
 */
export const initDbPool = (...args) => adapter.initDbPool(...args);

/**
 * Verifies database connectivity during startup or health checks.
 *
 * @returns {Promise<{ RESULT: number }>} Connectivity check result
 */
export const testDbConnection = (...args) => adapter.testDbConnection(...args);

/**
 * Executes a stored procedure and unwraps its result sets into a normalized shape.
 *
 * @param {string} spName - Stored procedure name (e.g., `'CMSGETBOOK'`)
 * @param {Array<any>} [params=[]] - Ordered parameter list passed to the stored procedure
 * @param {object|null} [executor] - Optional pool, connection, or scope from `withConnection`/`withTransaction`
 * @returns {Promise<{ firstRow: any, firstSet: any[], allSets: any[][], raw: any }>} Normalized SP result sets
 */
export const callSP = (...args) => adapter.callSP(...args);

/**
 * Borrows a single connection for sequential multi-SP reads, reusing any active scope.
 *
 * @param {(scope: { callSP: Function, query: Function }) => Promise<any>} callback - Async unit of work
 * @param {object|null} [externalScope=null] - Existing connection/transaction scope to reuse
 * @returns {Promise<any>} Result returned by `callback`
 */
export const withConnection = (...args) => adapter.withConnection(...args);

/**
 * Executes an async callback inside a database transaction (`COMMIT` on success, `ROLLBACK` on error).
 *
 * @param {(scope: { callSP: Function, query: Function }) => Promise<any>} callback - Transactional unit of work
 * @returns {Promise<any>} Result returned by `callback`
 */
export const withTransaction = (...args) => adapter.withTransaction(...args);

/**
 * Gracefully closes the active database connection pool.
 *
 * @returns {Promise<void>}
 */
export const closePool = (...args) => adapter.closePool(...args);
