import { callSP } from "../../db/connection.js";

/**
 * Retrieves all users using stored procedure `CMSLISTUSER`.
 * @param {number|null} [ISACTIVE=null] - Optional active flag filter.
 * @returns {Promise<Array<Object>>} List of user rows from `firstSet`.
 */
export const getAllUsers = async (ISACTIVE = null) => {
  const { firstSet } = await callSP("CMSLISTUSER", [ISACTIVE]);
  return firstSet;
};

/**
 * Retrieves all system/canteen roles using stored procedure `CMSLISTROL`.
 * @returns {Promise<Array<Object>>} List of role rows from `firstSet`.
 */
export const getAllRoles = async () => {
  const { firstSet } = await callSP("CMSLISTROL");
  return firstSet;
};

/**
 * Retrieves all customers using stored procedure `CMSLISTCUST`.
 * @param {string|null} [TYPECODE=null] - Optional customer type code filter.
 * @param {string|number|null} [STATUS=null] - Optional customer status filter.
 * @returns {Promise<Array<Object>>} List of customer rows from `firstSet`.
 */
export const getAllCustomers = async (TYPECODE = null, STATUS = null) => {
  const { firstSet } = await callSP("CMSLISTCUST", [TYPECODE, STATUS]);
  return firstSet;
};

/**
 * Finds a user and linked login metadata by login ID using stored procedure `CMSLOGININFO`.
 * @param {string} LOGINID - User login identifier.
 * @returns {Promise<Object|null>} Matching user login row (`firstRow`).
 */
export const findUserByLoginId = async (LOGINID) => {
  const { firstRow } = await callSP("CMSLOGININFO", [LOGINID]);
  return firstRow;
};

/**
 * Creates a user account using stored procedure `CMSADDUSER`.
 * @param {Object} params - User creation payload.
 * @param {string} params.LOGINID - Unique login ID.
 * @param {string} params.FULLNAME - User full name.
 * @param {string|null} [params.EMAIL=null] - Optional email address.
 * @param {string|null} [params.MOBILENO=null] - Optional mobile number.
 * @param {string} params.PWDHASH - Bcrypt password hash.
 * @param {string} [params.AUTHPROV="LOCAL"] - Authentication provider code.
 * @param {string|null} [params.AUTHID=null] - External authentication identifier.
 * @returns {Promise<Object|null>} Created user row containing `USERID` (`firstRow`).
 */
export const createUserUsingProcedure = async ({
  LOGINID,
  FULLNAME,
  EMAIL = null,
  MOBILENO = null,
  PWDHASH,
  AUTHPROV = "LOCAL",
  AUTHID = null,
}) => {
  const { firstRow } = await callSP("CMSADDUSER", [
    LOGINID,
    FULLNAME,
    EMAIL,
    MOBILENO,
    PWDHASH,
    AUTHPROV,
    AUTHID,
  ]);
  return firstRow;
};

/**
 * Retrieves a user by ID using stored procedure `CMSGETUSER`.
 * @param {number|string} USERID - User ID.
 * @returns {Promise<Object|null>} User record (`firstRow`).
 */
export const getUserById = async (USERID) => {
  const { firstRow } = await callSP("CMSGETUSER", [USERID]);
  return firstRow;
};

/**
 * Finds a user by ID using stored procedure `CMSGETUSER`.
 * @param {number|string} USERID - User ID.
 * @returns {Promise<Object|null>} User record (`firstRow`).
 */
export const findUserById = async (USERID) => {
  const { firstRow } = await callSP("CMSGETUSER", [USERID]);
  return firstRow;
};

/**
 * Finds a role by ID using stored procedure `CMSGETROL`.
 * @param {number|string} ROLEID - Role ID.
 * @returns {Promise<Object|null>} Role record (`firstRow`).
 */
export const findRoleById = async (ROLEID) => {
  const { firstRow } = await callSP("CMSGETROL", [ROLEID]);
  return firstRow;
};

/**
 * Assigns a system role to a user using stored procedure `CMSASSIGNUSERROLE`.
 * @param {Object} params - Role assignment parameters.
 * @param {number|string} params.USERID - Target user ID.
 * @param {number|string} params.ROLEID - Role ID to assign.
 * @param {number|string} params.ASSIGNEDBY - Acting administrator user ID.
 * @param {string|null} [params.VALIDFROM=null] - Optional validity start datetime.
 * @param {string|null} [params.VALIDUNTIL=null] - Optional validity end datetime.
 * @returns {Promise<boolean>} True once the procedure completes.
 */
export const assignRoleUsingProcedure = async ({
  USERID,
  ROLEID,
  ASSIGNEDBY,
  VALIDFROM = null,
  VALIDUNTIL = null,
}) => {
  await callSP("CMSASSIGNUSERROLE", [
    USERID,
    ROLEID,
    ASSIGNEDBY,
    VALIDFROM,
    VALIDUNTIL,
  ]);
  return true;
};

/**
 * Lists system roles assigned to a user using stored procedure `CMSLISTUSERROL`.
 * @param {number|string} USERID - Target user ID.
 * @returns {Promise<Array<Object>>} Assigned user role rows (`firstSet`).
 */
export const getUserRolesByUserId = async (USERID) => {
  const { firstSet } = await callSP("CMSLISTUSERROL", [USERID]);
  return firstSet;
};

/**
 * Assigns a canteen-scoped role to a user using stored procedure `CMSASSIGNCANROL`.
 * @param {Object} params - Canteen role assignment parameters.
 * @param {number|string} params.USERID - Target user ID.
 * @param {number|string} params.ROLEID - Role ID to assign.
 * @param {number|string} params.CANTEENID - Canteen ID.
 * @param {number|boolean} [params.ISDEFAULT=0] - Whether this canteen is the user's default (`1` or `0`).
 * @param {string|null} [params.VALIDFROM=null] - Optional validity start datetime.
 * @param {string|null} [params.VALIDUNTIL=null] - Optional validity end datetime.
 * @param {number|string} params.ASSIGNEDBY - Acting administrator user ID.
 * @returns {Promise<boolean>} True once the procedure completes.
 */
export const assignCanteenRoleUsingProcedure = async ({
  USERID,
  ROLEID,
  CANTEENID,
  ISDEFAULT = 0,
  VALIDFROM = null,
  VALIDUNTIL = null,
  ASSIGNEDBY,
}) => {
  await callSP("CMSASSIGNCANROL", [
    USERID,
    ROLEID,
    CANTEENID,
    ISDEFAULT ? 1 : 0,
    VALIDFROM,
    VALIDUNTIL,
    ASSIGNEDBY,
  ]);
  return true;
};

/**
 * Removes a canteen-scoped role from a user using stored procedure `CMSREMOVECANROL`.
 * @param {Object} params - Canteen role removal parameters.
 * @param {number|string} params.USERID - Target user ID.
 * @param {number|string} params.ROLEID - Role ID to remove.
 * @param {number|string} params.CANTEENID - Canteen ID.
 * @returns {Promise<boolean>} True once the procedure completes.
 */
export const removeCanteenRoleUsingProcedure = async ({
  USERID,
  ROLEID,
  CANTEENID,
}) => {
  await callSP("CMSREMOVECANROL", [USERID, ROLEID, CANTEENID]);
  return true;
};

/**
 * Lists canteen-scoped roles for a user using stored procedure `CMSLISTCANROL`.
 * @param {number|string} USERID - Target user ID.
 * @returns {Promise<Array<Object>>} Canteen role rows (`firstSet`).
 */
export const getCanteenRolesByUserId = async (USERID) => {
  const { firstSet } = await callSP("CMSLISTCANROL", [USERID]);
  return firstSet;
};

/**
 * Removes a system role from a user using stored procedure `CMSREMOVEUSERROLE`.
 * @param {Object} params - System role removal parameters.
 * @param {number|string} params.USERID - Target user ID.
 * @param {number|string} params.ROLEID - Role ID to remove.
 * @returns {Promise<boolean>} True once the procedure completes.
 */
export const removeUserRoleUsingProcedure = async ({ USERID, ROLEID }) => {
  await callSP("CMSREMOVEUSERROLE", [USERID, ROLEID]);
  return true;
};

/**
 * Retrieves both system and canteen role assignments for a user using stored procedure `CMSLISTUSERROLES`.
 * @param {number|string} USERID - Target user ID.
 * @returns {Promise<{SYSTEMROLES: Array<Object>, CANTEENROLES: Array<Object>}>} Unwrapped result sets: `allSets[0]` (system roles) and `allSets[1]` (canteen roles).
 */
export const getUserRolesSummary = async (USERID) => {
  const { allSets } = await callSP("CMSLISTUSERROLES", [Number(USERID)]);
  return {
    SYSTEMROLES: allSets[0] || [],
    CANTEENROLES: allSets[1] || [],
  };
};

/**
 * Finds a customer record linked to a user ID using stored procedure `CMSGETCUSTBYUSER`.
 * @param {number|string} USERID - User ID.
 * @returns {Promise<Object|null>} Customer record (`firstRow`).
 */
export const findCustomerByUserId = async (USERID) => {
  const { firstRow } = await callSP("CMSGETCUSTBYUSER", [USERID]);
  return firstRow;
};

/**
 * Creates a customer record using stored procedure `CMSADDCUST`.
 * @param {Object} params - Customer creation parameters.
 * @param {number|string|null} [params.USERID=null] - Optional linked user ID.
 * @param {string} params.CTYPECODE - Customer type code.
 * @param {string} params.DISPNAME - Display name.
 * @param {string} [params.STATUS="A"] - Customer status code.
 * @param {string|null} [params.VALIDFROM=null] - Optional validity start datetime.
 * @param {string|null} [params.VALIDUNTIL=null] - Optional validity end datetime.
 * @returns {Promise<Object|null>} Created customer row containing `CUSTOMERID` (`firstRow`).
 */
export const createCustomerUsingProcedure = async ({
  USERID = null,
  CTYPECODE,
  DISPNAME,
  STATUS = "A",
  VALIDFROM = null,
  VALIDUNTIL = null,
}) => {
  const { firstRow } = await callSP("CMSADDCUST", [
    USERID,
    CTYPECODE,
    DISPNAME,
    STATUS,
    VALIDFROM,
    VALIDUNTIL,
  ]);
  return firstRow;
};

/**
 * Retrieves a customer by ID using stored procedure `CMSGETCUST`.
 * @param {number|string} CUSTOMERID - Customer ID.
 * @returns {Promise<Object|null>} Customer record (`firstRow`).
 */
export const getCustomerById = async (CUSTOMERID) => {
  const { firstRow } = await callSP("CMSGETCUST", [CUSTOMERID]);
  return firstRow;
};

/**
 * Finds a customer by ID using stored procedure `CMSGETCUST`.
 * @param {number|string} CUSTOMERID - Customer ID.
 * @returns {Promise<Object|null>} Customer record (`firstRow`).
 */
export const findCustomerById = async (CUSTOMERID) => {
  const { firstRow } = await callSP("CMSGETCUST", [CUSTOMERID]);
  return firstRow;
};

/**
 * Finds a permanent employee profile by customer ID using stored procedure `CMSGETPERM`.
 * @param {number|string} CUSTOMERID - Customer ID.
 * @returns {Promise<Object|null>} Permanent employee profile (`firstRow`).
 */
export const findPermanentEmployeeByCustomerId = async (CUSTOMERID) => {
  const { firstRow } = await callSP("CMSGETPERM", [CUSTOMERID]);
  return firstRow;
};

/**
 * Creates a permanent employee profile using stored procedure `CMSADDPERM`.
 * @param {Object} params - Permanent employee payload.
 * @param {number|string} params.CUSTOMERID - Customer ID.
 * @param {string} params.EMPCODE - Employee code.
 * @param {string} params.DEPT - Department name/code.
 * @param {string} params.DESIG - Designation.
 * @returns {Promise<Object|null>} Created permanent employee row containing `PERMEMPID` (`firstRow`).
 */
export const createPermanentEmployeeUsingProcedure = async ({
  CUSTOMERID,
  EMPCODE,
  DEPT,
  DESIG,
}) => {
  const { firstRow } = await callSP("CMSADDPERM", [
    CUSTOMERID,
    EMPCODE,
    DEPT,
    DESIG,
  ]);
  return firstRow;
};

/**
 * Finds a customer by employee code, contract code, login ID, RFID key, or customer ID using stored procedure `CMSFINDCUSTBYIDENTIFIER`.
 * @param {string|number} identifier - Customer lookup identifier.
 * @returns {Promise<Object|null>} Matching customer row (`firstRow`).
 */
export const findCustomerByIdentifier = async (identifier) => {
  const { firstRow } = await callSP("CMSFINDCUSTBYIDENTIFIER", [
    String(identifier).trim(),
  ]);
  return firstRow;
};
