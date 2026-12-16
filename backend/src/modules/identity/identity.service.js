import {
  getAllUsers,
  getAllRoles,
  getAllCustomers,
  findUserByLoginId,
  createUserUsingProcedure,
  getUserById,
  findUserById,
  findRoleById,
  assignRoleUsingProcedure,
  getUserRolesByUserId,
  findCustomerByUserId,
  createCustomerUsingProcedure,
  getCustomerById,
  findCustomerById,
  findPermanentEmployeeByCustomerId,
  preRegisterPermanentEmployeeUsingProcedure,
  searchEmployeesFromVemp,
  listContractEmployeesFromDb,
  findContractorByCustomerId,
  registerContractEmployeeUsingProcedure,
  updateContractEmployeeUsingProcedure,
  listVisitorsFromDb,
  findVisitorByCustomerId,
  registerVisitorUsingProcedure,
  updateVisitorUsingProcedure,
  assignCanteenRoleUsingProcedure,
  removeCanteenRoleUsingProcedure,
  getCanteenRolesByUserId,
  removeUserRoleUsingProcedure,
  getUserRolesSummary,
  findCustomerByIdentifier as findCustomerByIdentifierRepository,
} from "./identity.repository.js";

import bcrypt from "bcrypt";
import { env } from "../../config/env.js";
import {
  BadRequestError,
  NotFoundError,
  ConflictError,
  DatabaseError,
} from "../../common/errors/appError.js";
import { toMySQLDateTime } from "../../utils/dateTime.js";

const normalizeOptionalDateTime = (value, fieldName) => {
  if (!value) return null;
  if (typeof value === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/.exec(value);
    const calendar = match && new Date(Date.UTC(+match[1], +match[2]-1, +match[3]));
    if (!calendar || calendar.toISOString().slice(0,10) !== match[0].trim().slice(0,10) ||
        /[ T](?!(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)?$)/.test(value))
      throw new BadRequestError("Invalid date or time for " + fieldName);
  }
  const formatted = toMySQLDateTime(value);
  if (!formatted || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(formatted)) {
    throw new BadRequestError(`Invalid datetime value for ${fieldName}`);
  }
  return formatted;
};

const hashInitialPassword = async (password) => {
  const effectivePassword = password || env.DEFAULT_TEMP_PASSWORD;
  return bcrypt.hash(effectivePassword, 10);
};

/**
 * Fetches all users, optionally filtered by active flag.
 * @param {number|null} [ISACTIVE=null] - Optional active flag filter.
 * @returns {Promise<Array<Object>>} List of user records.
 */
export const fetchUsers = async (ISACTIVE = null) => {
  return await getAllUsers(ISACTIVE);
};

/**
 * Fetches all defined roles.
 * @returns {Promise<Array<Object>>} List of role records.
 */
export const fetchRoles = async () => {
  return await getAllRoles();
};

/**
 * Fetches all customers.
 * @returns {Promise<Array<Object>>} List of customer records.
 */
export const fetchCustomers = async () => {
  return await getAllCustomers();
};

/**
 * Creates a new local or external user account with a bcrypt-hashed password.
 * @param {Object} userData - User input payload.
 * @returns {Promise<Object>} Newly created user record.
 */
export const createUser = async (userData) => {
  const existingUser = await findUserByLoginId(userData.LOGINID);

  if (existingUser) {
    throw new ConflictError("LOGINID already exists");
  }

  const passwordHash = await bcrypt.hash(userData.PASSWORD, 10);

  const created = await createUserUsingProcedure({
    LOGINID: userData.LOGINID,
    FULLNAME: userData.FULLNAME,
    EMAIL: userData.EMAIL || null,
    MOBILENO: userData.MOBILENO || null,
    PWDHASH: passwordHash,
    AUTHPROV: userData.AUTHPROV || "LOCAL",
    AUTHID: userData.AUTHID || null,
  });

  if (!created?.USERID) {
    throw new DatabaseError("User creation failed");
  }

  return await getUserById(created.USERID);
};

/**
 * Assigns an active system role to an active user.
 * @param {Object} roleData - Role assignment payload (`USERID`, `ROLEID`, optional `VALIDFROM`/`VALIDUNTIL`).
 * @param {number|string} assignedByUserId - Acting administrator user ID.
 * @returns {Promise<Array<Object>>} Updated list of system roles for the user.
 */
export const assignUserRole = async (roleData, assignedByUserId) => {
  const user = await findUserById(roleData.USERID);

  if (!user) {
    throw new NotFoundError("User not found");
  }

  if (Number(user.ISACTIVE) !== 1) {
    throw new BadRequestError("Cannot assign role to inactive user");
  }

  const role = await findRoleById(roleData.ROLEID);

  if (!role) {
    throw new NotFoundError("Role not found");
  }

  if (Number(role.ISACTIVE) !== 1) {
    throw new BadRequestError("Cannot assign inactive role");
  }

  await assignRoleUsingProcedure({
    USERID: roleData.USERID,
    ROLEID: roleData.ROLEID,
    ASSIGNEDBY: assignedByUserId,
    VALIDFROM: normalizeOptionalDateTime(roleData.VALIDFROM, "VALIDFROM"),
    VALIDUNTIL: normalizeOptionalDateTime(roleData.VALIDUNTIL, "VALIDUNTIL"),
  });

  return await getUserRolesByUserId(roleData.USERID);
};

/**
 * Creates a customer profile, validating linked user state when `USERID` is provided.
 * @param {Object} customerData - Customer creation payload.
 * @returns {Promise<Object>} Newly created customer record.
 */
export const createCustomer = async (customerData) => {
  if (customerData.USERID) {
    const user = await findUserById(customerData.USERID);

    if (!user) {
      throw new NotFoundError("User not found");
    }

    if (Number(user.ISACTIVE) !== 1) {
      throw new BadRequestError("Cannot create customer for inactive user");
    }

    const existingCustomer = await findCustomerByUserId(customerData.USERID);

    if (existingCustomer) {
      throw new ConflictError("Customer already exists for this user");
    }
  }

  const created = await createCustomerUsingProcedure({
    USERID: customerData.USERID || null,
    CTYPECODE: customerData.CTYPECODE,
    DISPNAME: customerData.DISPNAME,
    STATUS: customerData.STATUS || "ACT",
    VALIDFROM: normalizeOptionalDateTime(customerData.VALIDFROM, "VALIDFROM"),
    VALIDUNTIL: normalizeOptionalDateTime(customerData.VALIDUNTIL, "VALIDUNTIL"),
  });

  if (!created?.CUSTOMERID) {
    throw new DatabaseError("Customer creation failed");
  }

  return await getCustomerById(created.CUSTOMERID);
};



/**
 * Searches permanent employees from HR master `cowaa.CMS_VEMP` via `CMSSEARCHEMP`.
 * @param {string|null} [query=null] - Optional search keyword.
 * @returns {Promise<Array<Object>>} Matching employee rows with CMS registration status.
 */
export const searchEmployees = async (query = null) => {
  return searchEmployeesFromVemp(query || null);
};

/**
 * Pre-registers or resolves a permanent employee in CMS via `CMSREGPERM`.
 * @param {Object} payload - Registration payload (`EMPCODE`, `DEFAULTCANTEENID`/`CANTEENID`, optional access key).
 * @param {number|string|null} [createdBy=null] - Acting SYSADM user ID.
 * @returns {Promise<Object>} Registered permanent employee summary and profile.
 */
export const preRegisterPermanentEmployee = async (payload, createdBy = null) => {
  const defaultCanteenId = payload.DEFAULTCANTEENID || payload.CANTEENID;
  const created = await preRegisterPermanentEmployeeUsingProcedure({
    EMPCODE: payload.EMPCODE,
    DEFAULTCANTEENID: defaultCanteenId,
    KEYTYPE: payload.KEYTYPE || null,
    KEYVALUE: payload.KEYVALUE || null,
    CREATEDBY: createdBy,
  });

  if (!created?.CUSTOMERID) {
    throw new DatabaseError("Permanent employee registration failed");
  }

  const profile = await findPermanentEmployeeByCustomerId(created.CUSTOMERID);
  return {
    ...created,
    PROFILE: profile,
  };
};

/**
 * Lists contract employees (`CNT`) with optional status and default canteen filters.
 * @param {Object} [filters={}] - Optional filter query (`status`, `canteenId`).
 * @returns {Promise<Array<Object>>} Contract employee rows.
 */
export const listContractEmployees = async ({ status = null, canteenId = null } = {}) => {
  return listContractEmployeesFromDb({
    statusCode: status || null,
    canteenId: canteenId ? Number(canteenId) : null,
  });
};

/**
 * Registers a contract employee (`CONTCODE` = `LOGINID`, 7 chars) with a default initial password and `MUSTCHANGEPWD = 1`.
 * @param {Object} data - Contract employee payload.
 * @param {number|string} createdBy - Acting SYSADM user ID.
 * @returns {Promise<Object>} Newly created contractor profile with account metadata.
 */
export const createContractEmployee = async (data, createdBy) => {
  const pwdHash = await hashInitialPassword(data.PASSWORD);
  const created = await registerContractEmployeeUsingProcedure({
    CONTCODE: data.CONTCODE,
    PWDHASH: pwdHash,
    FULLNAME: data.FULLNAME,
    EMAIL: data.EMAIL || null,
    MOBILENO: data.MOBILENO || null,
    VENDORNAME: data.VENDORNAME || null,
    CONTSTART: normalizeOptionalDateTime(data.CONTSTART, "CONTSTART"),
    CONTEND: normalizeOptionalDateTime(data.CONTEND, "CONTEND"),
    DEFAULTCANTEENID: data.DEFAULTCANTEENID || null,
    DISPNAME: data.DISPNAME || null,
    KEYTYPE: data.KEYTYPE || null,
    KEYVALUE: data.KEYVALUE || null,
    EXPIRESAT: normalizeOptionalDateTime(data.EXPIRESAT, "EXPIRESAT"),
    CREATEDBY: createdBy,
    MUSTCHANGEPWD: 1,
  });

  if (!created?.CUSTOMERID) {
    throw new DatabaseError("Contract employee creation failed");
  }

  const profile = await findContractorByCustomerId(created.CUSTOMERID);
  return {
    ...profile,
    ...created,
    MUSTCHANGEPWD: 1,
  };
};

/**
 * Updates contract employee metadata, dates, default canteen and account status.
 * @param {number|string} customerId - Contract employee customer ID.
 * @param {Object} data - Fields to update.
 * @returns {Promise<Object>} Updated contractor profile.
 */
export const updateContractEmployee = async (customerId, data) => {
  const updated = await updateContractEmployeeUsingProcedure({
    clearFields: Object.keys(data).filter(key => data[key] === null),
    STATUSCODE: data.STATUSCODE,
    CUSTOMERID: customerId,
    VENDORNAME: data.VENDORNAME ?? null,
    CONTSTART: normalizeOptionalDateTime(data.CONTSTART, "CONTSTART"),
    CONTEND: normalizeOptionalDateTime(data.CONTEND, "CONTEND"),
    DEFAULTCANTEENID: data.DEFAULTCANTEENID ?? null,
  });

  if (!updated) throw new NotFoundError("Contract employee profile not found");
  return updated;
};

/**
 * Lists portal visitors (`VIS`) with optional status filter.
 * @param {Object} [filters={}] - Optional filter query (`status`).
 * @returns {Promise<Array<Object>>} Visitor profile rows.
 */
export const listVisitors = async ({ status = null } = {}) => {
  return listVisitorsFromDb(status || null);
};

/**
 * Registers a portal visitor (`VIS`) with login credentials, wallet, and `MUSTCHANGEPWD = 1` via `CMSREGVIS`.
 * @param {Object} data - Visitor creation payload.
 * @param {number|string} createdBy - Acting SYSADM user ID.
 * @returns {Promise<Object>} Newly created visitor profile with account metadata.
 */
export const createVisitor = async (data, createdBy) => {
  const pwdHash = await hashInitialPassword(data.PASSWORD);
  const visDate = normalizeOptionalDateTime(data.VISDATE, "VISDATE");
  const validUntil = normalizeOptionalDateTime(data.VALIDUNTIL, "VALIDUNTIL");

  if (validUntil < visDate) throw new BadRequestError("Validity cannot end before the visit date");
  const created = await registerVisitorUsingProcedure({
    VISNAME: data.VISNAME,
    VISMOBILE: data.VISMOBILE || null,
    VISORG: data.VISORG || null,
    VISPURPOSE: data.VISPURPOSE || null,
    VISDATE: visDate,
    VALIDUNTIL: validUntil,
    KEYTYPE: data.KEYTYPE || null,
    KEYVALUE: data.KEYVALUE || null,
    CREATEDBY: createdBy,
    LOGINID: data.LOGINID,
    PWDHASH: pwdHash,
    DEFAULTCANTEENID: data.DEFAULTCANTEENID || null,
    MUSTCHANGEPWD: 1,
  });

  if (!created?.CUSTOMERID) {
    throw new DatabaseError("Visitor registration failed");
  }

  const profile = await findVisitorByCustomerId(created.CUSTOMERID);
  return {
    ...profile,
    ...created,
    MUSTCHANGEPWD: 1,
  };
};

/**
 * Updates portal visitor metadata, validity, status, or default canteen via `CMSUPDVIS`.
 * @param {number|string} customerId - Visitor customer ID.
 * @param {Object} data - Fields to update.
 * @returns {Promise<Object>} Updated visitor profile.
 */
export const updateVisitor = async (customerId, data) => {
  const existing = await findVisitorByCustomerId(customerId);
  if (!existing) {
    throw new NotFoundError("Visitor profile not found");
  }

  if (data.VALIDUNTIL && normalizeOptionalDateTime(data.VALIDUNTIL, "VALIDUNTIL") < normalizeOptionalDateTime(existing.VISDATE, "VISDATE")) {
    throw new BadRequestError("Validity cannot end before the visit date");
  }
  await updateVisitorUsingProcedure({
    clearFields: Object.keys(data).filter(key => data[key] === null),
    CUSTOMERID: customerId,
    VISMOBILE: data.VISMOBILE ?? null,
    VISORG: data.VISORG ?? null,
    VISPURPOSE: data.VISPURPOSE ?? null,
    VALIDUNTIL: normalizeOptionalDateTime(data.VALIDUNTIL, "VALIDUNTIL"),
    STATUSCODE: data.STATUSCODE ?? null,
    DEFAULTCANTEENID: data.DEFAULTCANTEENID ?? null,
  });

  return findVisitorByCustomerId(customerId);
};

/**
 * Assigns a role to a user across one or more canteens, with optional default canteen flag.
 * @param {Object} canteenRoleData - Canteen role assignment payload.
 * @param {number|string} assignedByUserId - Acting administrator user ID.
 * @returns {Promise<Array<Object>>} Updated list of canteen roles for the user.
 */
export const assignCanteenRole = async (canteenRoleData, assignedByUserId) => {
  const user = await findUserById(canteenRoleData.USERID);
  if (!user) {
    throw new NotFoundError("User not found");
  }
  if (Number(user.ISACTIVE) !== 1) {
    throw new BadRequestError("Cannot assign role to inactive user");
  }

  const role = await findRoleById(canteenRoleData.ROLEID);
  if (!role) {
    throw new NotFoundError("Role not found");
  }
  if (Number(role.ISACTIVE) !== 1) {
    throw new BadRequestError("Cannot assign inactive role");
  }

  const canteenIds = [
    ...new Set(
      (canteenRoleData.CANTEENIDS?.length
        ? canteenRoleData.CANTEENIDS
        : [canteenRoleData.CANTEENID]
      ).map(Number)
    ),
  ];

  const defaultCanteenId = canteenRoleData.DEFAULTCANTEENID
    ? Number(canteenRoleData.DEFAULTCANTEENID)
    : null;

  const validFrom = normalizeOptionalDateTime(canteenRoleData.VALIDFROM, "VALIDFROM");
  const validUntil = normalizeOptionalDateTime(canteenRoleData.VALIDUNTIL, "VALIDUNTIL");

  for (const cid of canteenIds) {
    await assignCanteenRoleUsingProcedure({
      USERID: canteenRoleData.USERID,
      ROLEID: canteenRoleData.ROLEID,
      CANTEENID: cid,
      ISDEFAULT: defaultCanteenId
        ? cid === defaultCanteenId
          ? 1
          : 0
        : canteenRoleData.ISDEFAULT || 0,
      VALIDFROM: validFrom,
      VALIDUNTIL: validUntil,
      ASSIGNEDBY: assignedByUserId,
    });
  }

  return await getCanteenRolesByUserId(canteenRoleData.USERID);
};

/**
 * Removes a canteen role assignment from a user.
 * @param {Object} params - Removal parameters.
 * @param {number|string} params.USERID - Target user ID.
 * @param {number|string} params.ROLEID - Role ID to remove.
 * @param {number|string} params.CANTEENID - Canteen ID.
 * @returns {Promise<Array<Object>>} Remaining canteen roles for the user.
 */
export const removeCanteenRole = async ({ USERID, ROLEID, CANTEENID }) => {
  await removeCanteenRoleUsingProcedure({ USERID, ROLEID, CANTEENID });
  return await getCanteenRolesByUserId(USERID);
};

/**
 * Fetches canteen role assignments for a user.
 * @param {number|string} userId - Target user ID.
 * @returns {Promise<Array<Object>>} List of canteen role records.
 */
export const fetchCanteenRoles = async (userId) => {
  return await getCanteenRolesByUserId(userId);
};

/**
 * Removes a system role assignment from a user.
 * @param {Object} params - Removal parameters.
 * @param {number|string} params.USERID - Target user ID.
 * @param {number|string} params.ROLEID - Role ID to remove.
 * @returns {Promise<{SYSTEMROLES: Array<Object>, CANTEENROLES: Array<Object>}>} Updated role assignment summary.
 */
export const removeUserRole = async ({ USERID, ROLEID }) => {
  await removeUserRoleUsingProcedure({ USERID, ROLEID });
  return await getUserRolesSummary(USERID);
};

/**
 * Fetches both system and canteen role assignments for an existing user.
 * @param {number|string} userId - Target user ID.
 * @returns {Promise<{SYSTEMROLES: Array<Object>, CANTEENROLES: Array<Object>}>} User role assignment summary.
 */
export const fetchUserRolesSummary = async (userId) => {
  const user = await findUserById(userId);
  if (!user) {
    throw new NotFoundError("User not found");
  }
  return await getUserRolesSummary(userId);
};

/**
 * Looks up a customer profile by Employee ID (`CONTCODE` / `EMPCODE`), Login ID (`LOGINID`), RFID key, or Customer ID.
 * @param {string|number} identifier - Customer lookup identifier.
 * @returns {Promise<Object|null>} Matching customer record or `null` when identifier is empty.
 */
export const findCustomerByIdentifier = async (identifier) => {
  if (!identifier) return null;
  const cleanId = String(identifier).trim();
  if (!cleanId) return null;

  return await findCustomerByIdentifierRepository(cleanId);
};