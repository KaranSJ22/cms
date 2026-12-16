import { callSP, withConnection, withTransaction } from "../../db/connection.js";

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
  MUSTCHANGEPWD = 0,
}) => {
  const { firstRow } = await callSP("CMSADDUSER", [
    LOGINID,
    FULLNAME,
    EMAIL,
    MOBILENO,
    PWDHASH,
    AUTHPROV,
    AUTHID,
    MUSTCHANGEPWD ? 1 : 0,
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
export const getUserRolesSummary = async (USERID) =>
  withConnection(async (conn) => {
    const uid = Number(USERID);
    const { firstSet: systemRoles } = await conn.callSP("CMSLISTUSERROL", [uid]);
    const { firstSet: canteenRoles } = await conn.callSP("CMSLISTCANROL", [uid]);
    return {
      SYSTEMROLES: systemRoles || [],
      CANTEENROLES: canteenRoles || [],
    };
  });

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
  STATUS = "ACT",
  VALIDFROM = null,
  VALIDUNTIL = null,
  DEFCANTEENID = null,
}) => {
  const { firstRow } = await callSP("CMSADDCUST", [
    USERID,
    CTYPECODE,
    DISPNAME,
    STATUS,
    VALIDFROM,
    VALIDUNTIL,
    DEFCANTEENID,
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
 * Pre-registers or resolves a permanent employee against `cowaa.CMS_VEMP` using stored procedure `CMSREGPERM`.
 * @param {Object} params - Permanent employee registration parameters.
 * @param {string} params.EMPCODE - 7-character employee code (`LOGINID`).
 * @param {number|string} params.DEFAULTCANTEENID - Default canteen ID.
 * @param {string|null} [params.KEYTYPE=null] - Optional access key type.
 * @param {string|null} [params.KEYVALUE=null] - Optional access key value.
 * @param {number|null} [params.CREATEDBY=null] - Acting administrator user ID.
 * @returns {Promise<Object|null>} `{ USERID, CUSTOMERID, PERMEMPID, ACCKEYID }`.
 */
export const preRegisterPermanentEmployeeUsingProcedure = async ({
  EMPCODE,
  DEFAULTCANTEENID,
  KEYTYPE = null,
  KEYVALUE = null,
  CREATEDBY = null,
}) => {
  const { firstRow } = await callSP("CMSREGPERM", [
    EMPCODE,
    Number(DEFAULTCANTEENID),
    KEYTYPE,
    KEYVALUE,
    CREATEDBY,
  ]);
  return firstRow;
};

/**
 * Searches permanent employee HR master `cowaa.CMS_VEMP` using stored procedure `CMSSEARCHEMP`.
 * @param {string|null} [query=null] - Optional search keyword (matches code, name, or official email).
 * @returns {Promise<Array<Object>>} Matching HR employee records enriched with CMS registration status.
 */
export const searchEmployeesFromVemp = async (query = null) => {
  const { firstSet } = await callSP("CMSSEARCHEMP", [query || null]);
  return firstSet || [];
};

// The Sybase SYS status for inactive customers (11) is DIS.
const listStatus = (code) => ["INACT", "I", "DIS"].includes(code) ? "DIS" : code || null;

/**
 * Lists contract employees using stored procedure `CMSLISTCONT`.
 * @param {Object} [filters={}] - Optional status/canteen filters.
 * @param {string|null} [filters.statusCode=null] - Customer status filter (`ACT`/`INACT`).
 * @param {number|string|null} [filters.canteenId=null] - Default canteen ID filter.
 * @returns {Promise<Array<Object>>} Contract employee rows (`firstSet`).
 */
export const listContractEmployeesFromDb = async ({ statusCode = null, canteenId = null } = {}) => {
  const { firstSet } = await callSP("CMSLISTCONT", [
    listStatus(statusCode),
    canteenId ? Number(canteenId) : null,
  ]);
  return firstSet || [];
};

/**
 * Retrieves a contractor profile by customer ID using stored procedure `CMSGETCONT`.
 * @param {number|string} customerId - Customer ID.
 * @returns {Promise<Object|null>} Contractor profile (`firstRow`).
 */
export const findContractorByCustomerId = async (customerId) => {
  const { firstRow } = await callSP("CMSGETCONT", [Number(customerId)]);
  return firstRow;
};

/**
 * Registers a contract employee (`CONTCODE` = `LOGINID`, 7 chars) with a hashed initial password via `CMSREGCONT`.
 * @param {Object} params - Contractor registration payload aligned with `CMSREGCONT`.
 * @returns {Promise<Object|null>} `{ USERID, CUSTOMERID, CONTEMPID, WALLETID, ACCKEYID }`.
 */
export const registerContractEmployeeUsingProcedure = async ({
  CONTCODE,
  PWDHASH,
  FULLNAME = null,
  EMAIL = null,
  MOBILENO = null,
  VENDORNAME = null,
  CONTSTART = null,
  CONTEND = null,
  DEFAULTCANTEENID = null,
  DISPNAME = null,
  KEYTYPE = null,
  KEYVALUE = null,
  EXPIRESAT = null,
  CREATEDBY = null,
  MUSTCHANGEPWD = 1,
}) => {
  const { firstRow } = await callSP("CMSREGCONT", [
    CONTCODE,
    PWDHASH,
    FULLNAME,
    EMAIL,
    MOBILENO,
    VENDORNAME,
    CONTSTART,
    CONTEND,
    DEFAULTCANTEENID ? Number(DEFAULTCANTEENID) : null,
    DISPNAME,
    KEYTYPE,
    KEYVALUE,
    EXPIRESAT,
    CREATEDBY ? Number(CREATEDBY) : null,
    MUSTCHANGEPWD ? 1 : 0,
  ]);
  return firstRow;
};

/**
 * Updates a contractor profile and customer status together on one connection.
 * @param {Object} params - Contractor update fields.
 * @returns {Promise<Object|null>} Updated contractor, or null if not found.
 */
export const updateContractEmployeeUsingProcedure = async ({
  CUSTOMERID, VENDORNAME, CONTSTART, CONTEND, DEFAULTCANTEENID, STATUSCODE, clearFields = [],
}) => withTransaction(async (conn) => {
  const id = Number(CUSTOMERID);
  // Check the subtype before calling the general customer status procedures.
  const existing = await conn.callSP("CMSGETCONT", [id]);
  if (!existing.firstRow) return null;

  if (clearFields.length || [VENDORNAME, CONTSTART, CONTEND, DEFAULTCANTEENID].some((value) => value != null)) {
    await conn.callSP("CMSUPDCONT", [id, VENDORNAME, CONTSTART, CONTEND, DEFAULTCANTEENID, ...(clearFields.length ? [","+clearFields.join(",")+","] : [])]);
  }
  if (STATUSCODE) {
    await conn.callSP(STATUSCODE === "ACT" ? "CMSACTCUST" : "CMSDEACTCUST", [id]);
  }
  return (await conn.callSP("CMSGETCONT", [id])).firstRow;
});

/**
 * Lists registered visitors using stored procedure `CMSLISTVIS`.
 * @param {string|null} [statusCode=null] - Optional status filter (`ACT`/`INACT`).
 * @returns {Promise<Array<Object>>} Visitor profile rows (`firstSet`).
 */
export const listVisitorsFromDb = async (statusCode = null) => {
  const { firstSet } = await callSP("CMSLISTVIS", [listStatus(statusCode)]);
  return firstSet || [];
};

/**
 * Retrieves a visitor profile by customer ID using stored procedure `CMSGETVIS`.
 * @param {number|string} customerId - Customer ID.
 * @returns {Promise<Object|null>} Visitor profile (`firstRow`).
 */
export const findVisitorByCustomerId = async (customerId) => {
  const { firstRow } = await callSP("CMSGETVIS", [Number(customerId)]);
  return firstRow;
};

/**
 * Registers a portal visitor with login credentials and default `MUSTCHANGEPWD = 1` via `CMSREGVIS`.
 * @param {Object} params - Visitor registration payload aligned with `CMSREGVIS`.
 * @returns {Promise<Object|null>} `{ USERID, CUSTOMERID, VISITORID, WALLETID, ACCKEYID }`.
 */
export const registerVisitorUsingProcedure = async ({
  VISNAME,
  VISMOBILE = null,
  VISORG = null,
  VISPURPOSE = null,
  VISDATE,
  VALIDUNTIL,
  KEYTYPE = null,
  KEYVALUE = null,
  CREATEDBY,
  LOGINID,
  PWDHASH,
  DEFAULTCANTEENID = null,
  MUSTCHANGEPWD = 1,
}) => {
  const { firstRow } = await callSP("CMSREGVIS", [
    VISNAME,
    VISMOBILE,
    VISORG,
    VISPURPOSE,
    VISDATE,
    VALIDUNTIL,
    KEYTYPE,
    KEYVALUE,
    Number(CREATEDBY),
    LOGINID,
    PWDHASH,
    DEFAULTCANTEENID ? Number(DEFAULTCANTEENID) : null,
    MUSTCHANGEPWD ? 1 : 0,
  ]);
  return firstRow;
};

/**
 * Updates visitor profile details and validity using stored procedure `CMSUPDVIS`.
 * @param {Object} params - Visitor update fields.
 * @returns {Promise<Object|null>} `{ CUSTOMERID }`.
 */
export const updateVisitorUsingProcedure = async ({
  clearFields = [],
  CUSTOMERID,
  VISMOBILE = null,
  VISORG = null,
  VISPURPOSE = null,
  VALIDUNTIL = null,
  STATUSCODE = null,
  DEFAULTCANTEENID = null,
}) => {
  const { firstRow } = await callSP("CMSUPDVIS", [
    Number(CUSTOMERID),
    VISMOBILE,
    VISORG,
    VISPURPOSE,
    VALIDUNTIL,
    STATUSCODE,
    DEFAULTCANTEENID ? Number(DEFAULTCANTEENID) : null,
    ...(clearFields.length ? [","+clearFields.join(",")+","] : []),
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
