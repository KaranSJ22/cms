import { BadRequestError } from "../../common/errors/appError.js";
import * as WalkinRepository from "./walkin.repository.js";

/**
 * Service layer for counter walk-in lookup, visitor onboarding, active menu retrieval, and atomic serving.
 */
export class WalkinService {
    /**
     * 1. Employee Lookup (Permanent, Contract, OCE).
     * Searches by EMPCODE, LOGINID, or RFID Card.
     * @param {string} queryStr - Employee code, login ID, or RFID value.
     * @returns {Promise<Object|null>} Matching employee record or null.
     */
    static async employeeLookup(queryStr) {
        const result = await WalkinRepository.employeeLookup(queryStr);
        if (result?.LOOKUP_STATUS === "NOT_REGISTERED") {
            throw new BadRequestError("Not registered, log in to the portal once");
        }
        if (result?.LOOKUP_STATUS === "CONTRACT_EXPIRED") {
            throw new BadRequestError("Contract expired");
        }
        return result;
    }

    /**
     * 2. Visitor Lookup.
     * Searches by VISMOBILE (Phone number), VISNAME, or Visitor RFID.
     * @param {string} queryStr - Visitor mobile number, name, or RFID value.
     * @returns {Promise<Array<Object>>} Matching visitor records.
     */
    static async visitorLookup(queryStr) {
        return await WalkinRepository.visitorLookup(queryStr);
    }

    /**
     * 3. Quick Register Walk-In Visitor.
     * Creates Customer + Visitor + initial Wallet (₹0.00) + optional RFID in one atomic transaction.
     * @param {Object} visitorData - Visitor registration fields.
     * @param {string} visitorData.VISNAME - Visitor full name.
     * @param {string} visitorData.VISMOBILE - Visitor mobile number.
     * @param {string|null} [visitorData.VISORG] - Optional visitor organization.
     * @param {string|null} [visitorData.VISPURPOSE] - Optional visit purpose.
     * @param {string|null} [visitorData.KEYVALUE] - Optional RFID card value.
     * @param {number} staffUserId - Authenticated staff user ID.
     * @returns {Promise<Object|null>} Newly registered visitor summary.
     */
    static async registerVisitor({ VISNAME, VISMOBILE, VISORG, VISPURPOSE, KEYVALUE }, staffUserId) {
        return await WalkinRepository.registerVisitor(
            { VISNAME, VISMOBILE, VISORG, VISPURPOSE, KEYVALUE },
            staffUserId
        );
    }

    /**
     * 4. Get Today's Active Menu for Walk-In Counter.
     * Returns items for today's active meal slot with rates mapped by customer type.
     * @param {number|string} canteenId - Canteen identifier.
     * @param {string} [ctypeCode="PRM"] - Customer type code for pricing.
     * @returns {Promise<Array<Object>>} Active menu items with customer-specific rates.
     */
    static async getActiveMenu(canteenId, ctypeCode = "PRM") {
        return await WalkinRepository.getActiveMenu(canteenId, ctypeCode);
    }

    /**
     * 5. Direct Atomic Walk-In Serving.
     * - Permanent: No wallet deduction.
     * - Contract / Visitor: Checks and deducts wallet atomically.
     * - Directly records in CMS_BOOKING (STATUSID = 32 'SRV') and CMS_BOOKHIST.
     * @param {Object} orderData - Walk-in order payload.
     * @param {number|string} orderData.customerId - Customer identifier.
     * @param {number|string} orderData.canteenId - Canteen identifier.
     * @param {number|string} orderData.serviceId - Service identifier.
     * @param {Array<Object>} orderData.items - Ordered items array.
     * @param {number} staffUserId - Authenticated staff user ID.
     * @returns {Promise<Object>} Served booking receipt with line items and updated wallet balance.
     */
    static async serveWalkin({ customerId, canteenId, serviceId, items, offlineUuid }, staffUserId) {
        return await WalkinRepository.serveWalkin({ customerId, canteenId, serviceId, items, offlineUuid }, staffUserId);
    }
}
