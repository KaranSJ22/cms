import { callSP } from "../../db/connection.js";

/**
 * Creates a new wallet for a customer via SP `CMSADDWALLET`.
 * @param {number} customerId - Customer identifier.
 * @param {number} [openAmount=0] - Initial opening balance.
 * @param {number} createdBy - Authenticated user ID creating the wallet.
 * @param {string|null} [remarks=null] - Optional remarks.
 * @returns {Promise<Object|null>} Newly created wallet record from firstRow.
 */
export const addWallet = async (customerId, openAmount, createdBy, remarks) => {
  const { firstRow } = await callSP("CMSADDWALLET", [
    customerId,
    openAmount ?? 0,
    createdBy,
    remarks ?? null,
  ]);
  return firstRow;
};

/**
 * Adds money to an existing wallet (Top-Up) atomically via SP `CMSADDWALLETAMT`.
 * @param {Object} params - Top-up parameters.
 * @param {number} params.customerId - Customer identifier.
 * @param {number} params.amount - Top-up amount.
 * @param {string} [params.paymentMethod="CASH"] - Payment method code.
 * @param {string|null} [params.refNo=null] - Optional payment reference / UTR number.
 * @param {number} params.createdBy - Staff/manager user ID executing the top-up.
 * @param {string|null} [params.remarks=null] - Optional remarks.
 * @param {number|null} [params.canteenId=null] - Canteen ID where top-up was collected.
 * @returns {Promise<Object|null>} Updated wallet and transaction result from firstRow.
 */
export const addWalletAmount = async ({
  customerId,
  amount,
  paymentMethod = "CASH",
  refNo = null,
  createdBy,
  remarks = null,
  canteenId = null,
}) => {
  const { firstRow } = await callSP("CMSADDWALLETAMT", [
    customerId,
    amount,
    paymentMethod,
    refNo,
    createdBy,
    remarks,
    canteenId,
  ]);
  return firstRow;
};

/**
 * Gets wallet details for a customer via SP `CMSGETWALLET`.
 * @param {number} customerId - Customer identifier.
 * @returns {Promise<Object|null>} Wallet summary row from firstRow, or null if not found.
 */
export const getWallet = async (customerId) => {
  const { firstRow } = await callSP("CMSGETWALLET", [customerId]);
  return firstRow;
};

/**
 * Lists transactions for a customer's wallet via SP `CMSLISTWALLETTRAN`.
 * @param {number} customerId - Customer identifier.
 * @param {string|null} [fromDate=null] - Optional start date filter.
 * @param {string|null} [toDate=null] - Optional end date filter.
 * @param {number|string|null} [page=null] - Optional 1-based page number.
 * @param {number|string|null} [pageSize=null] - Optional page size.
 * @returns {Promise<Array<Object>>} Wallet transaction rows from firstSet.
 */
export const listWalletTransactions = async (
  customerId,
  fromDate = null,
  toDate = null,
  page = null,
  pageSize = null
) => {
  const { firstSet } = await callSP("CMSLISTWALLETTRAN", [
    customerId,
    fromDate ?? null,
    toDate ?? null,
    page ? Number(page) : null,
    pageSize ? Number(pageSize) : null,
  ]);
  return firstSet;
};

/**
 * Requests a withdrawal from the wallet via SP `CMSREQWALLETWD`.
 * @param {number} customerId - Customer identifier.
 * @param {number} amount - Requested withdrawal amount.
 * @param {number} requestedBy - User ID submitting the request.
 * @param {string|null} [remarks=null] - Optional request remarks.
 * @returns {Promise<Object|null>} Created withdrawal request row from firstRow.
 */
export const reqWalletWithdrawal = async (customerId, amount, requestedBy, remarks) => {
  const { firstRow } = await callSP("CMSREQWALLETWD", [
    customerId,
    amount,
    requestedBy,
    remarks ?? null,
  ]);
  return firstRow;
};

/**
 * Approves a pending withdrawal request via SP `CMSAPPWALLETWD`.
 * @param {number} walletWdId - Withdrawal request identifier.
 * @param {number} processedBy - Canteen manager user ID approving the request.
 * @param {string} [paymentMethod="CASH"] - Payout payment method.
 * @param {string|null} [refNo=null] - Optional payout reference number.
 * @param {string|null} [remarks=null] - Optional approval remarks.
 * @returns {Promise<Object|null>} Updated withdrawal record from firstRow.
 */
export const approveWalletWithdrawal = async (walletWdId, processedBy, paymentMethod, refNo, remarks) => {
  const { firstRow } = await callSP("CMSAPPWALLETWD", [
    Number(walletWdId),
    Number(processedBy),
    paymentMethod ?? "CASH",
    refNo ?? null,
    remarks ?? null,
  ]);
  return firstRow;
};

/**
 * Rejects a pending withdrawal request via SP `CMSREJWALLETWD`.
 * @param {number} walletWdId - Withdrawal request identifier.
 * @param {number} processedBy - Canteen manager user ID rejecting the request.
 * @param {string|null} [remarks=null] - Optional rejection remarks.
 * @returns {Promise<Object|null>} Updated withdrawal record from firstRow.
 */
export const rejectWalletWithdrawal = async (walletWdId, processedBy, remarks) => {
  const { firstRow } = await callSP("CMSREJWALLETWD", [
    Number(walletWdId),
    Number(processedBy),
    remarks ?? null,
  ]);
  return firstRow;
};

/**
 * Cancels a pending withdrawal request by the customer or manager via SP `CMSCANWALLETWD`.
 * @param {number} walletWdId - Withdrawal request identifier.
 * @param {number|null} customerId - Owning customer ID when cancelled by customer, or null for manager cancellation.
 * @param {string|null} [remarks=null] - Optional cancellation remarks.
 * @returns {Promise<Object|null>} Updated withdrawal record from firstRow.
 */
export const cancelWalletWithdrawal = async (walletWdId, customerId, remarks = null) => {
  const { firstRow } = await callSP("CMSCANWALLETWD", [
    Number(walletWdId),
    customerId !== null && customerId !== undefined ? Number(customerId) : null,
    remarks ?? null,
  ]);
  return firstRow;
};

/**
 * Lists withdrawal requests via SP `CMSLISTWALLETWD`.
 * Supports customer-scoped history, canteen-scoped manager queue, and global admin view.
 * @param {number|null} [customerId=null] - Optional customer identifier filter.
 * @param {string|null} [status=null] - Optional withdrawal status filter.
 * @param {number|null} [canteenId=null] - Optional canteen identifier filter.
 * @returns {Promise<Array<Object>>} Withdrawal request rows from firstSet.
 */
export const listWalletWithdrawals = async (customerId = null, status = null, canteenId = null) => {
  const { firstSet } = await callSP("CMSLISTWALLETWD", [
    customerId ?? null,
    status ?? null,
    canteenId ?? null,
  ]);
  return firstSet;
};
