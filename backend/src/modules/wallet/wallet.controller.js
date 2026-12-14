import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { BadRequestError, ForbiddenError } from "../../common/errors/appError.js";
import { WalletService } from "./wallet.service.js";
import { ROLES, hasAnyCanteenRole, getDefaultCanteenId } from "../../utils/roles.js";
/**
 * HTTP handlers for customer wallet and withdrawal operations.
 */
export class WalletController {
  /** Looks up a customer profile and wallet eligibility (GET /api/wallet/customer-lookup/:identifier). */
  static customerLookup = asyncHandler(async (req, res) => {
    const identifier =
      req.validated?.params?.identifier ??
      req.params.identifier ??
      req.params.customerId;

    const data = await WalletService.customerLookup(identifier);
    return sendSuccess(res, data, "Customer wallet lookup successful");
  });


  /** Creates a new wallet for an eligible customer (POST /api/wallet). */
  static createWallet = asyncHandler(async (req, res) => {
    const { customerId, openAmount, remarks } = req.validated.body;
    const createdBy = req.user.USERID;

    const data = await WalletService.addWallet(customerId, openAmount, createdBy, remarks);
    return sendSuccess(res, data, "Wallet created successfully", 201);
  });

  /** Credits a customer's wallet via CASH or UPI payment strategy (POST /api/wallet/topup). */
  static topupWallet = asyncHandler(async (req, res) => {
    let { customerId, amount, paymentMethod, refNo, remarks, canteenId } = req.validated.body;
    const createdBy = req.user.USERID;

    // Resolve canteenId from body, kiosk context, header, or user's canteen manager role
    if (!canteenId) {
      canteenId =
        req.kiosk?.canteenId ||
        (req.headers["x-canteen-id"] ? Number(req.headers["x-canteen-id"]) : null) ||
        getDefaultCanteenId(req.user, [ROLES.CNTMGR]);
    }

    if (!canteenId) {
      throw new BadRequestError("canteenId is required for wallet top-up");
    }

    const data = await WalletService.topUpWallet(
      customerId,
      amount,
      paymentMethod,
      refNo,
      createdBy,
      remarks,
      Number(canteenId),
      req.user
    );
    return sendSuccess(res, data, "Wallet top-up successful");
  });


  /** Fetches wallet balance and summary for a customer (GET /api/wallet/customer/:customerId). */
  static fetchWallet = asyncHandler(async (req, res) => {
    const { customerId } = req.validated.params;

    const data = await WalletService.getWallet(customerId);
    return sendSuccess(res, data, "Wallet fetched successfully");
  });

  /** Lists wallet transactions with optional date range and pagination (GET /api/wallet/customer/:customerId/transactions). */
  static fetchWalletTransactions = asyncHandler(async (req, res) => {
    const { customerId } = req.validated.params;
    const { fromDate, toDate, page, pageSize } = req.validated.query || {};

    const data = await WalletService.listTransactions(
      customerId,
      fromDate,
      toDate,
      page ? Number(page) : null,
      pageSize ? Number(pageSize) : null
    );
    if (data && data.pagination) {
      return sendSuccess(res, data.rows, "Wallet transactions fetched successfully", 200, data.pagination);
    }
    return sendSuccess(res, data, "Wallet transactions fetched successfully");
  });

  /** Submits a customer wallet withdrawal request (POST /api/wallet/withdraw/request). */
  static requestWithdrawal = asyncHandler(async (req, res) => {
    const userCustomerId = req.user?.CUSTOMERID ?? req.user?.CUSTOMER?.CUSTOMERID;
    if (!userCustomerId) {
      throw new ForbiddenError("Only registered wallet customers can request withdrawals");
    }
    const { customerId, amount, remarks } = req.validated.body;
    if (customerId !== undefined && customerId !== null && Number(customerId) !== userCustomerId) {
      throw new ForbiddenError("Withdrawal requests can only be submitted for your own wallet");
    }
    const requestedBy = req.user.USERID;

    const data = await WalletService.requestWithdrawal(userCustomerId, amount, requestedBy, remarks);
    return sendSuccess(res, data, "Withdrawal requested successfully", 201);
  });

  /** Approves a pending wallet withdrawal request (POST /api/wallet/withdraw/:walletWdId/approve). */
  static approveWithdrawal = asyncHandler(async (req, res) => {
    const { walletWdId } = req.validated.params;
    const { paymentMethod, refNo, remarks } = req.validated.body;
    const processedBy = req.user.USERID;

    const data = await WalletService.approveWithdrawal(
      walletWdId,
      processedBy,
      paymentMethod,
      refNo,
      remarks,
      req.user
    );
    return sendSuccess(res, data, "Withdrawal approved successfully");
  });

  /** Rejects a pending wallet withdrawal request (POST /api/wallet/withdraw/:walletWdId/reject). */
  static rejectWithdrawal = asyncHandler(async (req, res) => {
    const { walletWdId } = req.validated.params;
    const { remarks } = req.validated.body;
    const processedBy = req.user.USERID;

    const data = await WalletService.rejectWithdrawal(walletWdId, processedBy, remarks, req.user);
    return sendSuccess(res, data, "Withdrawal rejected successfully");
  });

  /** Lists wallet withdrawal requests for a customer or canteen manager queue (GET /api/wallet/withdraw/requests). */
  static fetchWithdrawals = asyncHandler(async (req, res) => {
    const { customerId, status, canteenId } = req.validated.query || {};

    const effectiveCanteenId =
      canteenId ||
      req.kiosk?.canteenId ||
      (req.headers["x-canteen-id"] ? Number(req.headers["x-canteen-id"]) : null);

    const data = await WalletService.listWithdrawals(
      customerId ?? null,
      status ?? null,
      effectiveCanteenId ? Number(effectiveCanteenId) : null,
      req.user
    );
    return sendSuccess(res, data, "Withdrawal requests fetched successfully");
  });

  /** Cancels a pending wallet withdrawal request (POST /api/wallet/withdraw/:walletWdId/cancel). */
  static cancelWithdrawal = asyncHandler(async (req, res) => {
    const { walletWdId } = req.validated.params;
    const { remarks } = req.validated.body || {};
    const isMgr = hasAnyCanteenRole(req.user, ROLES.CNTMGR);

    // If caller is canteen manager, pass null for customerId (staff cancellation) and pass req.user.
    // If caller is customer, pass their CUSTOMERID to enforce ownership in CMSCANWALLETWD.
    const customerId = isMgr
      ? null
      : (req.user?.CUSTOMERID ?? req.user?.CUSTOMER?.CUSTOMERID ?? null);

    const data = await WalletService.cancelWithdrawal(walletWdId, customerId, remarks, req.user);
    return sendSuccess(res, data, "Withdrawal request cancelled successfully");
  });
}

