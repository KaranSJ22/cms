import { CashPaymentStrategy } from "./cash.strategy.js";
import { UpiPaymentStrategy } from "./upi.strategy.js";
import { BadRequestError } from "../../../common/errors/appError.js";

/**
 * Factory for resolving concrete PaymentStrategy instances by payment method code.
 */
export class PaymentStrategyFactory {
    /**
     * Returns a PaymentStrategy instance for the given payment method.
     * @param {string} [paymentMethod="CASH"] - Payment method code ("CASH" or "UPI").
     * @returns {PaymentStrategy} Concrete payment strategy instance.
     */
    static getStrategy(paymentMethod = "CASH") {
        const method = (paymentMethod || "CASH").toUpperCase();

        switch (method) {
            case "CASH":
                return new CashPaymentStrategy();
            case "UPI":
                return new UpiPaymentStrategy();
            default:
                throw new BadRequestError(`Unsupported payment method: ${paymentMethod}`);
        }
    }
}
