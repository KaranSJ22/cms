import { callSP, withConnection } from "../../db/connection.js";

/**
 * Fetches user account details and active role assignments using single-result-set procedures
 * (`CMSLOGININFO`, `CMSGETACTUSRROL`, `CMSGETACTCANROL`) over one connection.
 *
 * @param {string} loginId - User login identifier
 * @returns {Promise<{USER: object|null, USERROLES: Array<object>, CONSUMERROLES: Array<object>, CANTEENROLES: Array<object>}>} User profile and active role assignments
 */
export const findLoginInfoByLoginId = async (loginId) =>
  withConnection(async (conn) => {
    const { firstRow: user } = await conn.callSP("CMSLOGININFO", [loginId]);
    if (!user) {
      return {
        USER: null,
        USERROLES: [],
        CONSUMERROLES: [],
        CANTEENROLES: [],
      };
    }

    const { firstSet: consumerRoles } = await conn.callSP("CMSGETACTUSRROL", [user.USERID]);
    const { firstSet: canteenRoles } = await conn.callSP("CMSGETACTCANROL", [user.USERID]);

    return {
      USER: user,
      USERROLES: consumerRoles || [],
      CONSUMERROLES: consumerRoles || [],
      CANTEENROLES: canteenRoles || [],
    };
  });

/**
 * Resolves user login info from a validated RFID/access key via `CMSVALIDATEACCKEY` and `CMSLOGININFO`.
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

  let keyIdentity;
  try {
    ({ firstRow: keyIdentity } = await callSP("CMSVALIDATEACCKEY", [trimmed]));
  } catch (error) {
    if (error?.sqlState === "45000") {
      return { USER: null, CONSUMERROLES: [], CANTEENROLES: [] };
    }
    throw error;
  }

  if (!keyIdentity?.LOGINID) {
    return { USER: null, CONSUMERROLES: [], CANTEENROLES: [] };
  }
  return findLoginInfoByLoginId(keyIdentity.LOGINID);
};

/**
 * Updates the user's default canteen preference via `CMSSETDEFCAN`.
 *
 * @param {number} userId - User ID
 * @param {number} canteenId - New default canteen ID
 * @returns {Promise<object|null>} First row returned by `CMSSETDEFCAN`
 */
export const updateUserDefaultCanteen = async (userId, canteenId) => {
  const { firstRow } = await callSP("CMSSETDEFCAN", [userId, canteenId]);
  return firstRow;
};

/**
 * Checks permanent employee eligibility and registration status against `cowaa.CMS_VEMP` via `CMSCHKEMP`.
 *
 * @param {string} empCode - 7-character employee code (`LOGINID`).
 * @returns {Promise<object|null>} Eligibility status row (`STATUS`: `'REGISTERED' | 'UNREGISTERED' | 'NOT_ELIGIBLE'`).
 */
export const checkEmployeeEligibility = async (empCode) => {
  const { firstRow } = await callSP("CMSCHKEMP", [empCode]);
  return firstRow;
};

/**
 * Registers a verified permanent employee in CMS tables via `CMSREGPERM`.
 *
 * @param {object} params - Permanent employee registration parameters.
 * @param {string} params.empCode - 7-character employee code (`LOGINID`).
 * @param {number} params.defaultCanteenId - Selected default canteen ID.
 * @param {string|null} [params.keyType=null] - Optional access key type.
 * @param {string|null} [params.keyValue=null] - Optional access key value.
 * @param {number|null} [params.createdBy=null] - Creator user ID; null for employee self-registration through SSO.
 * @returns {Promise<object|null>} Created `{ USERID, CUSTOMERID, PERMEMPID, ACCKEYID }` row.
 */
export const registerPermEmployee = async ({
  empCode,
  defaultCanteenId,
  keyType = null,
  keyValue = null,
  createdBy = null,
}) => {
  const { firstRow } = await callSP("CMSREGPERM", [
    empCode,
    Number(defaultCanteenId),
    keyType,
    keyValue,
    createdBy,
  ]);
  return firstRow;
};

/**
 * Updates a local user's password hash and clears `MUSTCHANGEPWD` via `CMSCHANGEPWD`.
 *
 * @param {number} userId - User ID.
 * @param {string} newPwdHash - New bcrypt password hash.
 * @returns {Promise<object|null>} First row (`{ USERID }`).
 */
export const changePassword = async (userId, newPwdHash) => {
  const { firstRow } = await callSP("CMSCHANGEPWD", [Number(userId), newPwdHash]);
  return firstRow;
};



/**
 * TODO: Needs to be done
 * Invokes the supplied password reset stored procedure when configured.
 * Parameter names/types are intentionally not assumed until the  SP contract is provided.
 *
 * @param {string} spName - Validated stored procedure name.
 * @param {Array<*>} [params=[]] - Ordered positional arguments forwarded to the client SP.
 * @returns {Promise<Array<object>>} Result rows returned by the client SP.
 */
export const callPasswordResetSP = async (spName, params = []) => {
  const { firstSet } = await callSP(spName, params);
  return firstSet || [];
};
