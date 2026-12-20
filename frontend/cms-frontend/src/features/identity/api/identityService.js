import api from '../../../config/axios';

export const identityService = {
  searchEmployees: async (params) => {
    const res = await api.get('/identity/employees/search', { params });
    const data = res.data.DATA || [];
    if (res.data.PAGINATION) data.pagination = res.data.PAGINATION;
    return data;
  },
  listContractors: async (params) => {
    const res = await api.get('/identity/contract-employees', { params });
    const data = res.data.DATA || [];
    if (res.data.PAGINATION) data.pagination = res.data.PAGINATION;
    return data;
  },
  createContractor: async (data) => (await api.post('/identity/contract-employees', data)).data.DATA,
  updateContractor: async (id, data) => (await api.put('/identity/contract-employees/' + id, data)).data.DATA,
  listVisitors: async (params) => {
    const res = await api.get('/identity/visitors', { params });
    const data = res.data.DATA || [];
    if (res.data.PAGINATION) data.pagination = res.data.PAGINATION;
    return data;
  },
  createVisitor: async (data) => (await api.post('/identity/visitors', data)).data.DATA,
  updateVisitor: async (id, data) => (await api.put('/identity/visitors/' + id, data)).data.DATA,

  // Users (Directory Lookup)
  getUsers: async () => {
    const response = await api.get('/identity/users');
    return response.data.DATA;
  },
  
  // Roles & System Role Assignment
  getRoles: async () => {
    const response = await api.get('/identity/roles');
    return response.data.DATA;
  },
  assignUserRole: async (roleData) => {
    const response = await api.post('/identity/user-roles', roleData);
    return response.data.DATA;
  },
  removeUserRole: async (roleData) => {
    const response = await api.delete('/identity/user-roles', { data: roleData });
    return response.data.DATA;
  },
  getUserRolesSummary: async (userId) => {
    const response = await api.get(`/identity/users/${userId}/roles`);
    return response.data.DATA;
  },

  // Canteen Role Governance (CNTMGR, CNTAST, CNTSTF)
  assignCanteenRole: async (canteenRoleData) => {
    const response = await api.post('/identity/canteen-roles', canteenRoleData);
    return response.data.DATA;
  },
  removeCanteenRole: async (canteenRoleData) => {
    const response = await api.delete('/identity/canteen-roles', { data: canteenRoleData });
    return response.data.DATA;
  },
  getCanteenRoles: async (userId) => {
    const response = await api.get(`/identity/canteen-roles/${userId}`);
    return response.data.DATA;
  },

  // Customers (Directory Lookup)
  getCustomers: async () => {
    const response = await api.get('/identity/customers');
    return response.data.DATA;
  },
};
