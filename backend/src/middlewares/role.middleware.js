import { getResourceCanteenId } from "../modules/canteen/canteen.service.js";
import {
  hasSystemRole,
  hasAnyCanteenRole,
  hasCanteenRoleFor,
  canAccessCanteen,
  getUserCanteenIds,
  getDefaultCanteenId,
  isSysAdmin
} from "../utils/roles.js";
export { getResourceCanteenId };

const sendForbidden = (req, res, message) =>
  res.status(403).json({
    SUCCESS: false,
    MESSAGE: message,
    CORRELATION_ID: req?.id || null,
  });


/**
 * Creates Express middleware restricting access to users with at least one allowed system role.
 * Responds with HTTP 401 when unauthenticated or HTTP 403 when lacking the required role.
 *
 * @param {...(string|string[])} allowedRoles - Permitted system role codes.
 * @returns {import("express").RequestHandler} Express middleware function.
 */
export const authorizeSystemRoles = (...allowedRoles) => {
  const flatRoles = allowedRoles.flat();
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        SUCCESS: false,
        MESSAGE: "Authentication required",
        CORRELATION_ID: req.id || null,
      });
    }

    const hasSysAccess = hasSystemRole(req.user, flatRoles);

    if (!hasSysAccess) {
      return sendForbidden(req, res, "You do not have permission to access this resource");
    }

    next();
  };
};

const canteenIdFromRequest = (req) =>
  req.params?.canteenId ??
  req.query?.canteenId ??
  req.body?.CANTEENID ??
  req.body?.canteenId ??
  req.validated?.params?.canteenId ??
  req.validated?.body?.CANTEENID ??
  req.validated?.query?.canteenId;

/**
 * Creates Express middleware authorizing an operational user for a specific canteen.
 * Use this only after the canteen ID has been established by a route parameter or trusted
 * resource lookup; never use a client-supplied body value for updates by ID.
 * Sets `req.canteenId` upon successful authorization.
 *
 * @param {string|string[]} allowedRoles - Permitted canteen role codes.
 * @param {function(import("express").Request): (Promise<number|string|undefined>|number|string|undefined)} [getCanteenId] - Resolver returning the target canteen ID from the request.
 * @returns {import("express").RequestHandler} Express middleware function.
 */
export const authorizeCanteenRoles = (
  allowedRoles,
  getCanteenId = async (req) => canteenIdFromRequest(req)
) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          SUCCESS: false,
          MESSAGE: "Authentication required",
          CORRELATION_ID: req.id || null,
        });
      }

      const resolvedCanteenId = await getCanteenId(req);
      const canteenId = Number(resolvedCanteenId);

      if (!Number.isInteger(canteenId) || canteenId <= 0) {
        return res.status(400).json({
          SUCCESS: false,
          MESSAGE: "A valid canteen ID is required for this operation",
          CORRELATION_ID: req.id || null,
        });
      }
      const hasAccess = canAccessCanteen(req.user, canteenId, allowedRoles);

      if (!hasAccess) {
        return sendForbidden(req, res, "You are not assigned to this canteen for this operation");
      }

      req.canteenId = canteenId;
      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Compatibility alias for {@link authorizeSystemRoles} on strictly global/admin routes.
 * New code should use `authorizeSystemRoles` explicitly.
 *
 * @type {typeof authorizeSystemRoles}
 */
export const authorizeRoles = authorizeSystemRoles;

/**
 * Creates Express middleware allowing access to system admins or users holding any of the
 * specified canteen roles in at least one assigned canteen.
 *
 * @param {...(string|string[])} allowedRoles - Permitted canteen role codes.
 * @returns {import("express").RequestHandler} Express middleware function.
 */
export const authorizeAnyCanteenRole = (...allowedRoles) => {
  const flatRoles = allowedRoles.flat();
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        SUCCESS: false,
        MESSAGE: "Authentication required",
        CORRELATION_ID: req.id || null,
      });
    }

    const hasAccess = isSysAdmin(req.user) || hasAnyCanteenRole(req.user, flatRoles);
    if (!hasAccess) {
      return sendForbidden(req, res, "You do not have permission for this operation in any canteen");
    }

    next();
  };
};
