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