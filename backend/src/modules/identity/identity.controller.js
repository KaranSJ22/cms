import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";

import {
  fetchUsers,
  fetchRoles,
  fetchCustomers,
  createUser,
  assignUserRole,
  createCustomer,
  createPermanentEmployee,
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

/** Creates a permanent employee profile for a customer. */
export const createPermanentEmployeeController = asyncHandler(
  async (req, res) => {
    const data = await createPermanentEmployee(req.validated.body);

    return sendSuccess(
      res,
      data,
      "Permanent employee profile created successfully",
      201
    );
  }
);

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