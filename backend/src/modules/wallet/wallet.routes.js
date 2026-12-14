/**
 * Wallet Routes
 * Exposes wallet lookup, creation, top-up, balance/transaction history, and withdrawal workflow endpoints.
 * Guards: All routes require `authenticate`. Operations enforce `canteenManagerOnly` (CNTMGR, no SYSADM),
 * `walletOwnerOrManager`, `customerWithdrawalGuard`, `withdrawalListGuard`, `cancelWithdrawalGuard`,
 * and resource-scoped `authorizeCanteenRoles(["CNTMGR"], getCanteenFromWalletWd)` for withdrawal approvals/rejections.
 */
import { Router } from "express";
import { WalletController } from "./wallet.controller.js";
import { walletValidation } from "./wallet.validation.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  authorizeCanteenRoles,
  getResourceCanteenId,
} from "../../middlewares/role.middleware.js";
import {
  ROLES,
  hasAnyCanteenRole,
  WALLET_CUST_TYPES,
} from "../../utils/roles.js";
const router = Router();

const getCanteenFromWalletWd = async (req) => {
  return await getResourceCanteenId("WALLETWD", req.params.walletWdId || req.params.id);
};

// Guard: Exclusively Canteen Manager (CNTMGR) - strictly no SYSADM
const isManager = (req) => hasAnyCanteenRole(req.user, ROLES.CNTMGR);

const getReqCustomerId = (req) => {
  return req.user?.CUSTOMERID ?? req.user?.CUSTOMER?.CUSTOMERID ?? null;
};

const getReqCustomerType = (req) => {
  return req.user?.CTYPECODE ?? req.user?.CUSTOMER?.CTYPECODE ?? null;
};

// Canteen Manager Only (CNTMGR, no SYSADM)
const canteenManagerOnly = [
  (req, res, next) => {
    if (isManager(req)) return next();
    return res.status(403).json({
      SUCCESS: false,
      MESSAGE: "You do not have permission for this operation in any canteen",
    });
  },
];

// Guard: Canteen Manager OR the owning customer (Contract Employee / Visitor)
const walletOwnerOrManager = [
  (req, res, next) => {
    if (isManager(req)) return next();

    const paramCustomerId = Number(req.params.customerId);
    const userCustomerId = getReqCustomerId(req);
    const userCtype = getReqCustomerType(req);

    if (
      userCustomerId &&
      userCustomerId === paramCustomerId &&
      WALLET_CUST_TYPES.includes(userCtype)
    ) {
      return next();
    }

    return res.status(403).json({
      SUCCESS: false,
      MESSAGE: "You do not have permission to view this wallet",
    });
  },
];

// Guard: Customer requesting withdrawal for their own wallet (no manager bypass)
const customerWithdrawalGuard = [
  (req, res, next) => {
    const bodyCustomerId =
      req.body?.customerId !== undefined && req.body?.customerId !== null
        ? Number(req.body.customerId)
        : null;
    const userCustomerId = getReqCustomerId(req);
    const userCtype = getReqCustomerType(req);

    if (
      userCustomerId &&
      (bodyCustomerId === null || bodyCustomerId === userCustomerId) &&
      WALLET_CUST_TYPES.includes(userCtype)
    ) {
      return next();
    }

    return res.status(403).json({
      SUCCESS: false,
      MESSAGE: "Withdrawal requests can only be submitted for your own wallet",
    });
  },
];

// Guard: Canteen Manager OR customer fetching their own withdrawal requests
const withdrawalListGuard = [
  (req, res, next) => {
    if (isManager(req)) return next();

    const queryCustomerId = Number(req.query?.customerId);
    const userCustomerId = getReqCustomerId(req);
    const userCtype = getReqCustomerType(req);

    if (
      userCustomerId &&
      queryCustomerId === userCustomerId &&
      WALLET_CUST_TYPES.includes(userCtype)
    ) {
      return next();
    }

    return res.status(403).json({
      SUCCESS: false,
      MESSAGE: "You do not have permission to view withdrawal requests",
    });
  },
];

// Guard: Canteen Manager OR customer cancelling their own withdrawal request
const cancelWithdrawalGuard = [
  (req, res, next) => {
    if (isManager(req)) return next();

    const userCustomerId = getReqCustomerId(req);
    const userCtype = getReqCustomerType(req);

    if (
      userCustomerId &&
      WALLET_CUST_TYPES.includes(userCtype)
    ) {
      return next();
    }

    return res.status(403).json({
      SUCCESS: false,
      MESSAGE: "You do not have permission to cancel withdrawal requests",
    });
  },
];

router.use(authenticate);

// Customer Profile & Wallet Lookup (Canteen Staff / Manager)
// Supports lookup by Employee ID (e.g. C001, P001), Login ID (cont1), or Customer ID
router.get(
  "/customer-lookup/:identifier",
  ...canteenManagerOnly,
  validate(walletValidation.customerLookup),
  WalletController.customerLookup
);


// Create a wallet (Canteen Manager)
router.post(
  "/",
  ...canteenManagerOnly,
  validate(walletValidation.createWallet),
  WalletController.createWallet
);

// Top up a wallet (Canteen Manager)
router.post(
  "/topup",
  ...canteenManagerOnly,
  validate(walletValidation.topupWallet),
  WalletController.topupWallet
);

// Fetch wallet details (Canteen Manager OR owning Customer)
router.get(
  "/customer/:customerId",
  ...walletOwnerOrManager,
  validate(walletValidation.fetchWallet),
  WalletController.fetchWallet
);

// Fetch wallet transactions (Canteen Manager OR owning Customer)
router.get(
  "/customer/:customerId/transactions",
  ...walletOwnerOrManager,
  validate(walletValidation.fetchTransactions),
  WalletController.fetchWalletTransactions
);

// Request a withdrawal (Owning Customer)
router.post(
  "/withdraw/request",
  ...customerWithdrawalGuard,
  validate(walletValidation.requestWithdrawal),
  WalletController.requestWithdrawal
);

// Approve a withdrawal (Canteen Manager of the employee's default canteen)
router.post(
  "/withdraw/:walletWdId/approve",
  ...canteenManagerOnly,
  authorizeCanteenRoles(["CNTMGR"], getCanteenFromWalletWd),
  validate(walletValidation.approveWithdrawal),
  WalletController.approveWithdrawal
);

// Reject a withdrawal (Canteen Manager of the employee's default canteen)
router.post(
  "/withdraw/:walletWdId/reject",
  ...canteenManagerOnly,
  authorizeCanteenRoles(["CNTMGR"], getCanteenFromWalletWd),
  validate(walletValidation.rejectWithdrawal),
  WalletController.rejectWithdrawal
);

// Cancel a withdrawal request (Canteen Staff OR owning Customer)
router.post(
  "/withdraw/:walletWdId/cancel",
  ...cancelWithdrawalGuard,
  validate(walletValidation.cancelWithdrawal),
  WalletController.cancelWithdrawal
);

// List withdrawal requests (Canteen Manager OR owning Customer)
router.get(
  "/withdraw/requests",
  ...withdrawalListGuard,
  validate(walletValidation.fetchWithdrawals),
  WalletController.fetchWithdrawals
);

export default router;
