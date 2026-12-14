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
  createPermanentEmployeeUsingProcedure,
  assignCanteenRoleUsingProcedure,
  removeCanteenRoleUsingProcedure,
  getCanteenRolesByUserId,
  removeUserRoleUsingProcedure,
  getUserRolesSummary,
  findCustomerByIdentifier as findCustomerByIdentifierRepository,
} from "./identity.repository.js";

import bcrypt from "bcrypt";
import {
  BadRequestError,
  NotFoundError,
  ConflictError,
  DatabaseError,
} from "../../common/errors/appError.js";
import { toMySQLDateTime } from "../../utils/dateTime.js";

const normalizeOptionalDateTime = (value, fieldName) => {
  if (!value) return null;
  const formatted = toMySQLDateTime(value);
  if (!formatted || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(formatted)) {
    throw new BadRequestError(`Invalid datetime value for ${fieldName}`);
  }
  return formatted;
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
 * Creates a permanent employee profile for an active `PRM` customer.
 * @param {Object} employeeData - Permanent employee payload (`CUSTOMERID`, `EMPCODE`, `DEPT`, `DESIG`).
 * @returns {Promise<Object>} Full joined permanent employee profile.
 */
export const createPermanentEmployee = async (employeeData) => {
  const customer = await findCustomerById(employeeData.CUSTOMERID);

  if (!customer) {
    throw new NotFoundError("Customer not found");
  }

  if (customer.CTYPECODE !== "PRM") {
    throw new BadRequestError("Customer type must be PERMANENT");
  }

  const statusId = customer.STATUSID ?? customer.STATUS;
  const statusCode = customer.STATUSCODE;
  if (statusId !== 10 && statusCode !== "ACT") {
    throw new BadRequestError("Cannot create permanent employee profile for inactive customer");
  }

  const existingProfile = await findPermanentEmployeeByCustomerId(
    employeeData.CUSTOMERID
  );

  if (existingProfile) {
    throw new ConflictError("Permanent employee profile already exists for this customer");
  }

  const created = await createPermanentEmployeeUsingProcedure({
    CUSTOMERID: employeeData.CUSTOMERID,
    EMPCODE: employeeData.EMPCODE,
    DEPT: employeeData.DEPT,
    DESIG: employeeData.DESIG,
  });

  if (!created?.PERMEMPID) {
    throw new DatabaseError("Permanent employee profile creation failed");
  }

  // Use CMSGETPERM (via findPermanentEmployeeByCustomerId) to return the
  // full joined profile including customer and user details.
  return await findPermanentEmployeeByCustomerId(employeeData.CUSTOMERID);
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