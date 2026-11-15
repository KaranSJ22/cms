import odbc from "odbc";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { DatabaseError, BadRequestError } from "../common/errors/appError.js";

const connectionString =
    `Driver={Adaptive Server Enterprise};` +
    `servername=${env.DB_SERVER};` +
    `Database=${env.DB_NAME};` +
    `Uid=${env.DB_USER};` +
    `Pwd=${env.DB_PASSWORD};`;

let dbPool = null;

export const initDbPool = async () => {
    try {
        logger.info(
            { server: env.DB_SERVER, database: env.DB_NAME },
            "Initializing Sybase ODBC connection pool..."
        );

        dbPool = await odbc.pool({
            connectionString,
            initialSize: env.DB_POOL_MIN || 2,
            maxSize: env.DB_POOL_MAX || 10,
            connectionTimeout: 10,
        });

        logger.info("Sybase ODBC Connection Pool initialized successfully.");
        return dbPool;
    } catch (error) {
        logger.fatal({ err: error }, "Failed to initialize Sybase ODBC connection pool");

        if (error.odbcErrors && Array.isArray(error.odbcErrors)) {
            error.odbcErrors.forEach((err) => {
                logger.error({ odbcErr: err }, "ODBC Diagnostic Error");
            });
        }

        await closePool();
        throw new DatabaseError("Database pool initialization failed");
    }
};

export const getPool = () => {
    if (!dbPool) {
        throw new DatabaseError("Database pool not initialized. Call initDbPool() first.");
    }
    return dbPool;
};

export const closePool = async () => {
    if (dbPool) {
        try {
            await dbPool.close();
            dbPool = null;
            logger.info("Sybase ODBC Connection Pool closed successfully.");
        } catch (error) {
            logger.error({ err: error }, "Error closing Sybase connection pool");
        }
    }
};

export const callSP = async (procName, params = []) => {
    let connection;
    try {
        const pool = getPool();
        connection = await pool.connect();

        const cleanName = procName.replace(/^(CALL\s+|\{|\}|\(.*\))/gi, "").trim();
        const paramValues = Array.isArray(params) ? params : Object.values(params || {});
        const placeholders = paramValues.length > 0
            ? paramValues.map(() => "?").join(", ")
            : "";

        const query = `{CALL ${cleanName}(${placeholders})}`;
        const result = await connection.query(query, paramValues);
        return result;

    } catch (error) {
        logger.error({ procName, err: error }, "Stored procedure execution error");

        const sqlState = error.state || error.sqlState || error.odbcErrors?.[0]?.state;
        if (sqlState === "45000") {
            const opError = new BadRequestError(error.message || "Business logic rule violation");
            opError.odbcErrors = error.odbcErrors;
            throw opError;
        }

        const dbError = new DatabaseError(`Database execution failed for ${procName}: ${error.message}`);
        dbError.odbcErrors = error.odbcErrors;
        throw dbError;

    } finally {
        if (connection) {
            try {
                await connection.close();
            } catch (closeErr) {
                logger.warn({ err: closeErr }, "Error releasing connection to pool");
            }
        }
    }
};

// Backwards compatibility shim: all existing repository calls continue working unchanged
export const pool = {
    query: async (sql, params = []) => {
        const match = sql.match(/CALL\s+([A-Za-z0-9_]+)/i);
        const procName = match ? match[1] : sql;
        const result = await callSP(procName, params);
        return [[result], null];
    },
};