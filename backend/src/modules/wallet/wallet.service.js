import * as walletRepo from "./wallet.repository.js";
import { findCustomerByIdentifier } from "../identity/identity.service.js";
import { PaymentStrategyFactory } from "./strategies/paymentStrategy.factory.js";
import { getResourceCanteenId } from "../canteen/canteen.service.js";
import {
  BadRequestError,
  NotFoundError,
  ForbiddenError,
} from "../../common/errors/appError.js";
import {
  ROLES,
  WALLET_ROLES,
  WALLET_CUST_TYPES,
  hasCanteenRoleFor,
  getUserCanteenIds,
  getDefaultCanteenId,
} from "../../utils/roles.js";

export class WalletService {
  /**
   * Look up a customer profile and check their wallet eligibility & activation status.
   * Supports lookup by Employee ID (CONTCODE / EMPCODE), Login ID (LOGINID), or Customer ID.
   */
  static async customerLookup(identifier) {
    const customer = await findCustomerByIdentifier(identifier);
    if (!customer) {
      throw new NotFoundError(`No employee or customer record found matching "${identifier}"`);
    }

    const isEligible = WALLET_CUST_TYPES.includes(customer.CTYPECODE);
    const isPermanent = customer.CTYPECODE === "PRM";

    const wallet = await walletRepo.getWallet(customer.CUSTOMERID);

    return {
      customer: {
        CUSTOMERID: customer.CUSTOMERID,
        USERID: customer.USERID,
        LOGINID: customer.LOGINID,
        FULLNAME: customer.FULLNAME,
        DISPNAME: customer.DISPNAME,
        CTYPECODE: customer.CTYPECODE,
        CTYPENAME: customer.CTYPENAME,
        STATUSCODE: customer.STATUSCODE,
        EMPLOYEE_CODE:
          customer.EMPLOYEE_CODE ||
          customer.CONTCODE ||
          customer.EMPCODE ||
          customer.LOGINID,
        CONTCODE: customer.CONTCODE || null,
        EMPCODE: customer.EMPCODE || null,
        VENDORNAME: customer.VENDORNAME || null,
        DEPT: customer.DEPT || null,
        DESIG: customer.DESIG || null,
      },
      isEligible,
      isPermanent,
      hasWallet: !!wallet,
      wallet: wallet || null,
    };
  }

  /**
   * Add a new wallet for a customer.
   */
  static async addWallet(customerId, openAmount, createdBy, remarks) {
    return await walletRepo.addWallet(customerId, openAmount, createdBy, remarks);
  }

  /**
   * Top-Up Wallet using Strategy Pattern, Canteen Attribution, & Status Master Codes
   */
  static async topUpWallet(
    customerId,
    amount,
    paymentMethod,
    refNo,
    createdBy,
    remarks,
    canteenId,
    user
  ) {
    // 1. Verify Canteen Manager Authority
    if (!hasCanteenRoleFor(user, canteenId, ROLES.CNTMGR)) {
      throw new ForbiddenError(
        "You are not authorized as Canteen Manager for the selected canteen"
      );
    }

    // 2. Resolve Strategy via Factory (SOLID: Open-Closed Principle)
    const strategy = PaymentStrategyFactory.getStrategy(paymentMethod);
    await strategy.validate({ amount, refNo });

    // 3. Customer Type & Status Check
    const cust = await findCustomerByIdentifier(customerId);
    if (!cust) throw new NotFoundError("Customer not found or inactive");

    if (!WALLET_CUST_TYPES.includes(cust.CTYPECODE)) {
      throw new BadRequestError("Only contract employees and visitors are eligible for wallet top-up");
    }

    const topupAmount = Number(amount);
    if (topupAmount <= 0) {
      throw new BadRequestError("Top-up amount must be greater than zero");
    }

    // Rule: Contract employees have ₹100 minimum; Visitors have no minimum (can pay exact amount)
    if (["CNT", "CONTEMP", "CONT"].includes(cust.CTYPECODE) && topupAmount < 100.0) {
      throw new BadRequestError(
        "Contract employee top-up amount must be at least ₹100.00"
      );
    }

    // 4. Execute Payment Strategy
    const paymentResult = await strategy.processPayment({
      amount: topupAmount,
      customer: cust,
      refNo,
      createdBy,
      remarks,
    });

    // 5. Execute Atomic Top-Up via Stored Procedure
    const result = await walletRepo.addWalletAmount({
      customerId: cust.CUSTOMERID,
      amount: topupAmount,
      paymentMethod: paymentResult.paymentMethod,
      refNo: paymentResult.refNo || null,
      createdBy,
      remarks: paymentResult.remarks,
      canteenId,
    });

    const amountVal = Number(result?.AMOUNT ?? topupAmount);
    const balanceVal = Number(result?.BALANCE ?? result?.BALAFTER ?? 0);
    const balAfterVal = Number(result?.BALAFTER ?? balanceVal);
    const balBeforeVal = Number(
      result?.BALBEFORE !== undefined && result?.BALBEFORE !== null
        ? result.BALBEFORE
        : (balAfterVal - amountVal).toFixed(2)
    );

    return {
      walletId: result?.WALLETID,
      customerId: result?.CUSTOMERID || cust.CUSTOMERID,
      amount: amountVal,
      balBefore: balBeforeVal,
      balAfter: balAfterVal,
      canteenId: result?.CANTEENID || canteenId,
      refNo: result?.REFNO || paymentResult.refNo,
      paymentMethod: result?.PAYMENTMETHOD || paymentResult.paymentMethod,
    };
  }

  /**
   * Get wallet details.
   */
  static async getWallet(customerId) {
    const result = await walletRepo.getWallet(customerId);
    if (!result) {
      throw new NotFoundError("Wallet not found");
    }
    return result;
  }

  /**
   * List wallet transactions with optional pagination metadata.
   */
  static async listTransactions(customerId, fromDate, toDate, page = null, pageSize = null) {
    if (fromDate && toDate && fromDate > toDate) {
      throw new BadRequestError("fromDate cannot be greater than toDate");
    }

    const effectivePage = page ? Math.max(1, Number(page)) : 1;
    const effectivePageSize = pageSize ? Math.min(Math.max(1, Number(pageSize)), 100) : 20;

    const rows = await walletRepo.listWalletTransactions(
      customerId,
      fromDate,
      toDate,
      page ? effectivePage : null,
      pageSize ? effectivePageSize : null
    );

    if (page && pageSize) {
      const totalRows = Number(rows[0]?.TOTALROWS || 0);
      const limit = Number(rows[0]?.PAGESIZE || effectivePageSize || 20);
      const totalPages = Number(rows[0]?.TOTALPAGES || (totalRows > 0 ? Math.ceil(totalRows / limit) : 1));
      const currentPage = Number(rows[0]?.CURRENTPAGE || effectivePage || 1);

      return {
        rows,
        pagination: {
          totalRows,
          currentPage,
          pageSize: limit,
          totalPages,
        },
      };
    }

    return rows;
  }

  /**
   * Request a withdrawal.
   * Ensures contract employees have an assigned default canteen.
   */
  static async requestWithdrawal(customerId, amount, requestedBy, remarks) {
    const cust = await findCustomerByIdentifier(customerId);
    if (!cust) throw new NotFoundError("Customer not found or inactive");

    if (!WALLET_CUST_TYPES.includes(cust.CTYPECODE)) {
      throw new ForbiddenError(
        "Only contract employees and visitors are eligible for wallet withdrawals"
      );
    }

    if (["CNT", "CONTEMP", "CONT"].includes(cust.CTYPECODE)) {
      if (!cust.DEFAULTCANTEENID) {
        throw new BadRequestError(
          "Contract employee does not have an assigned default canteen for withdrawal processing"
        );
      }
    }

    return await walletRepo.reqWalletWithdrawal(
      customerId,
      amount,
      requestedBy,
      remarks
    );
  }

  /**
   * Approve a withdrawal.
   * Validates acting manager is authorized for the employee's default canteen.
   */
  static async approveWithdrawal(walletWdId, processedBy, paymentMethod, refNo, remarks, user = null) {
    if (!user) {
      throw new ForbiddenError("Authentication required to approve withdrawal");
    }

    const targetCanteenId = await getResourceCanteenId("WALLETWD", walletWdId);
    if (!targetCanteenId) {
      throw new BadRequestError("Withdrawal request has no valid default canteen routing");
    }

    if (!hasCanteenRoleFor(user, targetCanteenId, ROLES.CNTMGR)) {
      throw new ForbiddenError(
        "You are only authorized to approve withdrawals for your assigned canteen"
      );
    }

    return await walletRepo.approveWalletWithdrawal(
      walletWdId,
      processedBy,
      paymentMethod,
      refNo,
      remarks
    );
  }

  /**
   * Reject a withdrawal.
   * Validates acting manager is authorized for the employee's default canteen.
   */
  static async rejectWithdrawal(walletWdId, processedBy, remarks, user = null) {
    if (!user) {
      throw new ForbiddenError("Authentication required to reject withdrawal");
    }

    const targetCanteenId = await getResourceCanteenId("WALLETWD", walletWdId);
    if (!targetCanteenId) {
      throw new BadRequestError("Withdrawal request has no valid default canteen routing");
    }

    if (!hasCanteenRoleFor(user, targetCanteenId, ROLES.CNTMGR)) {
      throw new ForbiddenError(
        "You are only authorized to reject withdrawals for your assigned canteen"
      );
    }

    return await walletRepo.rejectWalletWithdrawal(walletWdId, processedBy, remarks);
  }

  /**
   * Cancel a withdrawal request by customer or authorized canteen manager.
   */
  static async cancelWithdrawal(walletWdId, customerId, remarks, user = null) {
    if (!customerId) {
      if (!user) {
        throw new ForbiddenError("Authentication required for manager cancellation");
      }
      const targetCanteenId = await getResourceCanteenId("WALLETWD", walletWdId);
      if (!targetCanteenId) {
        throw new BadRequestError("Withdrawal request has no valid default canteen routing");
      }
      if (!hasCanteenRoleFor(user, targetCanteenId, ROLES.CNTMGR)) {
        throw new ForbiddenError(
          "You are only authorized to cancel withdrawals for your assigned canteen"
        );
      }
    }

    return await walletRepo.cancelWalletWithdrawal(walletWdId, customerId, remarks);
  }

  /**
   * List withdrawal requests.
   * Scoped to customer (employee view) or assigned canteen (canteen manager view).
   */
  static async listWithdrawals(customerId = null, status = null, canteenId = null, user = null) {
    // If customerId is provided, caller is an employee fetching their own request history
    if (customerId) {
      return await walletRepo.listWalletWithdrawals(customerId, status, null);
    }

    // Manager queue (No SYSADM allowed in wallet module)
    if (!user) {
      throw new ForbiddenError("Authentication required to view withdrawal queue");
    }

    const managerCanteens = getUserCanteenIds(user, ROLES.CNTMGR);
    if (managerCanteens.length === 0) {
      throw new ForbiddenError("You are not authorized as canteen manager for any canteen");
    }

    let effectiveCanteenId = canteenId ? Number(canteenId) : null;
    if (effectiveCanteenId) {
      if (!managerCanteens.includes(effectiveCanteenId)) {
        throw new ForbiddenError(
          "You are not authorized to view withdrawal requests for the selected canteen"
        );
      }
    } else {
      effectiveCanteenId = getDefaultCanteenId(user, [ROLES.CNTMGR]) || managerCanteens[0];
    }

    return await walletRepo.listWalletWithdrawals(null, status, effectiveCanteenId);
  }
}
