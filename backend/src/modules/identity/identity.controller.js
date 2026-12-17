import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";

import {
  fetchUsers,
  fetchRoles,
  fetchCustomers,
  createUser,
  assignUserRole,
  createCustomer,
  searchEmployees,
  preRegisterPermanentEmployee,
  listContractEmployees,
  createContractEmployee,
  updateContractEmployee,
  listVisitors,
  createVisitor,
  updateVisitor,
  assignCanteenRole,
  removeCanteenRole,
  fetchCanteenRoles,
  removeUserRole,
  fetchUserRolesSummary,
} from "./identity.service.js";

/** Lists all system users. */
export const getUsers = asyncHandler(async (req, res) => {
  const data = await fetchUsers();
  return sendSuccess(res, data, "Users fetched successfully");
});

/** Lists all defined system and canteen roles. */
export const getRoles = asyncHandler(async (req, res) => {
  const data = await fetchRoles();
  return sendSuccess(res, data, "Roles fetched successfully");
});

/** Lists all customer profiles. */
export const getCustomers = asyncHandler(async (req, res) => {
  const data = await fetchCustomers();
  return sendSuccess(res, data, "Customers fetched successfully");
});

/** Creates a new user account. */
export const createUserController = asyncHandler(async (req, res) => {
  const data = await createUser(req.validated.body);

  return sendSuccess(res, data, "User created successfully", 201);
});

/** Assigns a system role to a user. */
export const assignUserRoleController = asyncHandler(async (req, res) => {
  const data = await assignUserRole(req.validated.body, req.user.USERID);

  return sendSuccess(res, data, "Role assigned successfully", 201);
});

/** Creates a new customer record. */
export const createCustomerController = asyncHandler(async (req, res) => {
  const data = await createCustomer(req.validated.body);

  return sendSuccess(res, data, "Customer created successfully", 201);
});

/** Searches HR employee master (`cowaa.CMS_VEMP`) for SYSADM role or pre-registration workflows. */
export const searchEmployeesController = asyncHandler(async (req, res) => {
  const data = await searchEmployees(req.validated.query?.q || null);
  return sendSuccess(res, data, "Employees fetched successfully");
});

/** Pre-registers a verified permanent employee against `cowaa.CMS_VEMP`. */
export const preRegisterPermanentEmployeeController = asyncHandler(async (req, res) => {
  const data = await preRegisterPermanentEmployee(req.validated.body, req.user.USERID);
  return sendSuccess(res, data, "Permanent employee registered successfully", 201);
});

/** Lists contract employees. */
export const listContractEmployeesController = asyncHandler(async (req, res) => {
  const data = await listContractEmployees(req.validated.query);
  return sendSuccess(res, data, "Contract employees fetched successfully");
});

/** Creates a contract employee with default initial password (`MUSTCHANGEPWD = 1`). */
export const createContractEmployeeController = asyncHandler(async (req, res) => {
  const data = await createContractEmployee(req.validated.body, req.user.USERID);
  return sendSuccess(res, data, "Contract employee created successfully", 201);
});

/** Updates a contract employee's vendor, validity, or default canteen. */
export const updateContractEmployeeController = asyncHandler(async (req, res) => {
  const data = await updateContractEmployee(req.validated.params.customerId, req.validated.body);
  return sendSuccess(res, data, "Contract employee updated successfully", 200);
});

/** Lists registered visitors. */
export const listVisitorsController = asyncHandler(async (req, res) => {
  const data = await listVisitors(req.validated.query);
  return sendSuccess(res, data, "Visitors fetched successfully");
});

/** Creates a visitor customer profile (`CUSTOMERID`), wallet, and optional access key (no portal login). */
export const createVisitorController = asyncHandler(async (req, res) => {
  const data = await createVisitor(req.validated.body, req.user.USERID);
  return sendSuccess(res, data, "Visitor created successfully", 201);
});

/** Updates a visitor's profile, validity, status, or default canteen. */
export const updateVisitorController = asyncHandler(async (req, res) => {
  const data = await updateVisitor(req.validated.params.customerId, req.validated.body);
  return sendSuccess(res, data, "Visitor updated successfully", 200);
});

/** Assigns a canteen-scoped role to a user. */
export const assignCanteenRoleController = asyncHandler(async (req, res) => {
  const data = await assignCanteenRole(req.validated.body, req.user.USERID);
  return sendSuccess(res, data, "Canteen role assigned successfully", 201);
});

/** Removes a canteen-scoped role from a user. */
export const removeCanteenRoleController = asyncHandler(async (req, res) => {
  const data = await removeCanteenRole(req.validated.body);
  return sendSuccess(res, data, "Canteen role removed successfully", 200);
});

/** Lists canteen-scoped roles for a target or authenticated user. */
export const getCanteenRolesController = asyncHandler(async (req, res) => {
  const data = await fetchCanteenRoles(req.params.userId || req.user.USERID);
  return sendSuccess(res, data, "Canteen roles fetched successfully");
});

/** Removes a system role from a user. */
export const removeUserRoleController = asyncHandler(async (req, res) => {
  const data = await removeUserRole(req.validated.body);
  return sendSuccess(res, data, "System role removed successfully", 200);
});

/** Retrieves combined system and canteen role assignments for a user. */
export const getUserRolesSummaryController = asyncHandler(async (req, res) => {
  const data = await fetchUserRolesSummary(req.params.userId || req.user.USERID);
  return sendSuccess(res, data, "User role assignments fetched successfully");
});