import { PaymentStrategy } from "./payment.strategy.js";
import { BadRequestError } from "../../../common/errors/appError.js";

/**
 * Concrete PaymentStrategy implementation for counter cash top-ups.
 */
export class CashPaymentStrategy extends PaymentStrategy {
    /**
     * Validates that the cash top-up amount is positive.
     * @param {Object} params - Validation inputs.
     * @param {number} params.amount - Cash amount.
     * @returns {Promise<boolean>} True when valid.
     */
    async validate({ amount }) {
        if (!amount || Number(amount) <= 0) {
            throw new BadRequestError("Cash amount must be greater than zero");
        }
        return true;
    }

    /**
     * Builds the normalized cash payment result.
     * @param {Object} params - Payment inputs.
     * @param {string|null} [params.refNo] - Optional receipt reference number.
     * @param {string|null} [params.remarks] - Optional remarks.
     * @returns {Promise<{success: boolean, paymentMethod: string, refNo: string|null, remarks: string}>} Cash payment result.
     */
    async processPayment({ refNo, remarks }) {
        return {
            success: true,
            paymentMethod: "CASH",
            refNo: refNo || null, // Will use CMSGENAUTO if null
            remarks: remarks || "Counter cash deposit",
        };
    }
}
