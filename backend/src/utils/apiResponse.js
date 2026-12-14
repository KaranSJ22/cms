/**
 * Sends a standardized JSON success response.
 *
 * @param {import("express").Response} res - Express response object.
 * @param {*} [data=null] - Payload assigned to `DATA`.
 * @param {string} [message="Success"] - Human-readable status message.
 * @param {number} [statusCode=200] - HTTP status code.
 * @param {Object|null} [pagination=null] - Optional pagination metadata attached as `PAGINATION`.
 * @returns {import("express").Response} Express JSON response.
 */
export const sendSuccess = (
  res,
  data = null,
  message = "Success",
  statusCode = 200,
  pagination = null
) => {
  const response = {
    SUCCESS: true,
    MESSAGE: message,
    DATA: data,
  };
  if (pagination !== null && pagination !== undefined) {
    response.PAGINATION = pagination;
  }
  return res.status(statusCode).json(response);
};

/**
 * Sends a standardized JSON error response with correlation ID and optional error details.
 *
 * @param {import("express").Response} res - Express response object.
 * @param {string} [message="Something went wrong"] - Human-readable error message.
 * @param {number} [statusCode=500] - HTTP status code.
 * @param {*} [errors=null] - Optional structured validation or field errors attached as `ERRORS`.
 * @param {string|null} [correlationId=null] - Optional correlation ID (falls back to `res.req?.id`).
 * @returns {import("express").Response} Express JSON response.
 */
export const sendError = (
  res,
  message = "Something went wrong",
  statusCode = 500,
  errors = null,
  correlationId = null
) => {
  const resolvedCorrelationId = correlationId || res.req?.id || null;

  const response = {
    SUCCESS: false,
    MESSAGE: message,
    CORRELATION_ID: resolvedCorrelationId,
  };
  if (errors !== null && errors !== undefined) {
    response.ERRORS = errors;
  }
  return res.status(statusCode).json(response);
};