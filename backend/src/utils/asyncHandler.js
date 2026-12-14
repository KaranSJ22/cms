/**
 * Wraps an async Express route or middleware handler and forwards rejected promises to `next`.
 *
 * @param {function(import("express").Request, import("express").Response, import("express").NextFunction): Promise<*>} fn - Async handler function.
 * @returns {import("express").RequestHandler} Express middleware forwarding rejections to `next`.
 */
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};