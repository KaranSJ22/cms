// centralized-decentralized architecture

/**
 * Base operational error class carrying an HTTP status code and stack trace.
 */
export class AppError extends Error {
    /**
     * Creates an operational `AppError`.
     *
     * @param {string} message - Human-readable error message.
     * @param {number} statusCode - HTTP status code associated with the error.
     */
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.name = this.constructor.name;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * HTTP 400 Bad Request operational error.
 */
export class BadRequestError extends AppError {
    /**
     * @param {string} [message='Invalid request parameters'] - Error description.
     */
    constructor(message = 'Invalid request parameters') {
        super(message, 400);
    }
}

/**
 * HTTP 401 Unauthenticated operational error.
 */
export class UnauthenticatedError extends AppError {
    /**
     * @param {string} [message='Authentication required'] - Error description.
     */
    constructor(message = 'Authentication required') {
        super(message, 401);
    }
}

/**
 * HTTP 403 Forbidden operational error.
 */
export class ForbiddenError extends AppError {
    /**
     * @param {string} [message='Access denied.'] - Error description.
     */
    constructor(message = 'Access denied.') {
        super(message, 403);
    }
}

/**
 * HTTP 404 Not Found operational error.
 */
export class NotFoundError extends AppError {
    /**
     * @param {string} [message='Resource not found'] - Error description.
     */
    constructor(message = 'Resource not found') {
        super(message, 404);
    }
}

/**
 * HTTP 500 Database operation operational error.
 */
export class DatabaseError extends AppError {
    /**
     * @param {string} [message='Database operation failed'] - Error description.
     */
    constructor(message = 'Database operation failed') {
        super(message, 500);
    }
}

/**
 * HTTP 401 Unauthorized operational error.
 */
export class UnauthorizedError extends AppError {
    /**
     * @param {string} [message='Unauthorized'] - Error description.
     */
    constructor(message = 'Unauthorized') {
        super(message, 401);
    }
}

/**
 * HTTP 409 Conflict operational error.
 */
export class ConflictError extends AppError {
    /**
     * @param {string} [message='Resource conflict or duplicate entry'] - Error description.
     */
    constructor(message = 'Resource conflict or duplicate entry') {
        super(message, 409);
    }
}
