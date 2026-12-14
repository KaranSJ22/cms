import { callSP } from "../../db/connection.js";

/**
 * Fetches user account details and role assignments by login ID via `CMSLOGININFO`.
 *
 * @param {string} loginId - User login identifier
 * @returns {Promise<{USER: object|null, USERROLES: Array<object>, CONSUMERROLES: Array<object>, CANTEENROLES: Array<object>}>} Unwrapped result sets: `allSets[0][0]` is the user profile, `allSets[1]` is system/consumer roles, and `allSets[2]` is canteen role assignments
 */
export const findLoginInfoByLoginId = async (loginId) => {
  const { allSets } = await callSP("CMSLOGININFO", [loginId]);

  return {
    USER: allSets[0]?.[0] || null,
    USERROLES: allSets[1] || [],
    CONSUMERROLES: allSets[1] || [],
    CANTEENROLES: allSets[2] || [],
  };
};

/**
 * Resolves user login info from an RFID/access key via `CMSVALIDATEACCKEY` and `CMSLOGININFO`,
 * falling back to direct login ID lookup if key validation fails.
 *
 * @param {string} rfidUid - Scanned RFID card UID or badge identifier
 * @returns {Promise<{USER: object|null, USERROLES?: Array<object>, CONSUMERROLES: Array<object>, CANTEENROLES: Array<object>}>} User profile and role assignments, or empty structure if `rfidUid` is blank
 */
export const findLoginInfoByRfid = async (rfidUid) => {
  const trimmed = (rfidUid || "").trim();
  if (!trimmed) {
    return {
      USER: null,
      CONSUMERROLES: [],
      CANTEENROLES: [],
    };
  }

  try {
    const { firstRow: keyIdentity } = await callSP("CMSVALIDATEACCKEY", [trimmed]);
    if (keyIdentity?.LOGINID) {
      return findLoginInfoByLoginId(keyIdentity.LOGINID);
    }
  } catch {
    // If validation fails or doesn't match, fallback to loginId lookup
  }

  return findLoginInfoByLoginId(trimmed);
};

/**
 * Updates the user's default canteen preference via `CMSUPDUSERDEFAULTCANTEEN`.
 *
 * @param {number} userId - User ID
 * @param {number} canteenId - New default canteen ID
 * @returns {Promise<object|null>} First row returned by `CMSUPDUSERDEFAULTCANTEEN`
 */
export const updateUserDefaultCanteen = async (userId, canteenId) => {
  const { firstRow } = await callSP("CMSUPDUSERDEFAULTCANTEEN", [userId, canteenId]);
  return firstRow;
};
