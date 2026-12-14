/**
 * Abstract Payment Strategy interface for wallet top-up payment methods.
 */
export class PaymentStrategy {
    /**
     * Validates payment-specific parameters before touching the database.
     * @param {Object} params - Payment validation inputs.
     * @param {number} params.amount - Payment amount.
     * @param {Object} [params.customer] - Customer record.
     * @param {Object} [params.details] - Additional payment details.
     * @returns {Promise<boolean>} True if validation succeeds.
     */
    async validate({ amount, customer, details }) {
        throw new Error("validate() must be implemented by concrete strategy");
    }

    /**
     * Executes or verifies the payment.
     * @param {Object} params - Payment processing inputs.
     * @param {number} params.amount - Payment amount.
     * @param {Object} [params.customer] - Customer record.
     * @param {string|null} [params.refNo] - Payment reference or UTR number.
     * @param {number} [params.createdBy] - Staff/manager user ID.
     * @param {string|null} [params.remarks] - Optional remarks.
     * @returns {Promise<{success: boolean, paymentMethod?: string, refNo: string|null, remarks: string}>} Normalized payment result.
     */
    async processPayment({ amount, customer, refNo, createdBy, remarks }) {
        throw new Error("processPayment() must be implemented by concrete strategy");
    }
}
