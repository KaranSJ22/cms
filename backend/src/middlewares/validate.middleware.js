import { logger } from "../utils/logger.js";

/**
 * Creates Express middleware that validates `{ body, params, query }` against a Zod schema.
 * Assigns parsed output to `req.validated` on success, or returns HTTP 400 with field issues.
 *
 * @param {import("zod").ZodTypeAny} schema - Zod schema defining `body`, `params`, and/or `query`.
 * @returns {import("express").RequestHandler} Express validation middleware.
 */
export const validate = (schema) => {
  return (req, res, next) => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      const issues = result.error?.issues || result.error?.errors || [];
      const errorMessage =
        issues.map((e) => `${e.path?.join(".") || "field"}: ${e.message}`).join(", ") ||
        "Validation Error";

      // Log structured warning without dumping raw req.body (prevents credential/PII leaks)
      logger.warn(
        {
          CORRELATION_ID: req.id || null,
          METHOD: req.method,
          URL: req.originalUrl || req.url,
          issues: issues.map((e) => ({
            path: e.path?.join(".") || "field",
            message: e.message,
            code: e.code,
          })),
        },
        `Zod validation failed: ${errorMessage}`
      );

      return res.status(400).json({
        SUCCESS: false,
        MESSAGE: errorMessage,
        ERRORS: result.error?.flatten ? result.error.flatten() : result.error,
        CORRELATION_ID: req.id || null,
      });
    }

    req.validated = result.data;
    next();
  };
};