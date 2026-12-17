import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { ForbiddenError } from "../../common/errors/appError.js";
import { STAFF_ROLES, canAccessCanteen } from "../../utils/roles.js";
import { WalkinService } from "./walkin.service.js";

/**
 * HTTP handlers for walk-in counter operations.
 */
export class WalkinController {
    /** Searches an employee by code, login ID, or RFID (GET /api/walkin/employee-lookup). */
    static employeeLookup = asyncHandler(async (req, res) => {
        const data = await WalkinService.employeeLookup(req.validated.query.query);
        return sendSuccess(res, data, data ? "Employee found" : "Employee not found");
    });

    /** Searches visitors by mobile, name, or RFID (GET /api/walkin/visitor-lookup). */
    static visitorLookup = asyncHandler(async (req, res) => {
        const data = await WalkinService.visitorLookup(req.validated.query.query);
        return sendSuccess(res, data, "Visitors retrieved successfully");
    });

    /** Registers a walk-in visitor with an initial wallet (POST /api/walkin/register-visitor). */
    static registerVisitor = asyncHandler(async (req, res) => {
        const data = await WalkinService.registerVisitor(req.validated.body, req.user.USERID);
        return sendSuccess(res, data, "Visitor registered successfully", 201);
    });

    /** Fetches today's active menu items for the walk-in counter (GET /api/walkin/active-menu). */
    static activeMenu = asyncHandler(async (req, res) => {
        const { canteenId, ctypeCode } = req.validated.query;
        if (!canAccessCanteen(req.user, canteenId, STAFF_ROLES)) {
            throw new ForbiddenError("You are not assigned to this canteen for walk-in operations");
        }
        const data = await WalkinService.getActiveMenu(canteenId, ctypeCode);
        return sendSuccess(res, data, "Active menu fetched successfully");
    });

    /** Submits and serves a direct walk-in meal order (POST /api/walkin/serve). */
    static serveWalkin = asyncHandler(async (req, res) => {
        const canteenId = req.validated.body.canteenId;
        if (!canAccessCanteen(req.user, canteenId, STAFF_ROLES)) {
            throw new ForbiddenError("You are not assigned to this canteen for walk-in operations");
        }
        const data = await WalkinService.serveWalkin(req.validated.body, req.user.USERID);
        return sendSuccess(res, data, "Walk-in meal served successfully", 201);
    });
}
