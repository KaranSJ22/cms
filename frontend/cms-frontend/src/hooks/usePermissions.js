import { useAuth } from './useAuth'
import {
  ROLES,
  STAFF_ROLES,
  hasSystemRole,
  isSysAdmin,
  hasAnyCanteenRole,
  hasCanteenRoleFor,
  canAccessCanteen,
  getUserCanteenIds,
  getDefaultCanteenId,
} from '../utils/roles'

/**
 * Role-checking utilities based on centralized role governance.
 */
export function usePermissions() {
  const { user } = useAuth()

  if (!user) {
    return {
      hasSystemRole: () => false,
      hasCanteenRole: () => false,
      hasCanteenRoleFor: () => false,
      canAccessCanteen: () => false,
      getUserCanteenIds: () => [],
      getDefaultCanteenId: () => null,
      isAdmin: false,
      isCanteenManager: false,
      isCanteenAssistant: false,
      isCanteenStaff: false,
      isEmployee: false,
      isCanteenWorker: false,
      canManageMenu: false,
      canApproveDayMenu: false,
      canManageWallet: false,
      canServeBookings: false,
      primaryRole: null,
    }
  }

  const isAdmin = isSysAdmin(user)
  const isCanteenManager = hasAnyCanteenRole(user, ROLES.CNTMGR)
  const isCanteenAssistant = hasAnyCanteenRole(user, ROLES.CNTAST)
  const isCanteenStaff = hasAnyCanteenRole(user, ROLES.CNTSTF)
  const isCanteenWorker = hasAnyCanteenRole(user, STAFF_ROLES)

  // Employee = has a CUSTOMER record but no canteen roles
  const isEmployee = !isCanteenWorker && !isAdmin

  // Feature-level permission shortcuts
  const canManageMenu = hasAnyCanteenRole(user, ROLES.CNTMGR, ROLES.CNTAST)
  const canApproveDayMenu = isCanteenManager
  const canManageWallet = isCanteenManager
  const canServeBookings = isCanteenWorker

  // Derive primary role label for nav/display
  let primaryRole = null
  if (isAdmin) primaryRole = ROLES.SYSADM
  else if (isCanteenManager) primaryRole = ROLES.CNTMGR
  else if (isCanteenAssistant) primaryRole = ROLES.CNTAST
  else if (isCanteenStaff) primaryRole = ROLES.CNTSTF
  else if (isEmployee) primaryRole = 'EMPLOYEE'

  return {
    hasSystemRole: (...roles) => hasSystemRole(user, ...roles),
    hasCanteenRole: (...roles) => hasAnyCanteenRole(user, ...roles),
    hasCanteenRoleFor: (canteenId, ...roles) => hasCanteenRoleFor(user, canteenId, ...roles),
    canAccessCanteen: (canteenId, ...roles) => canAccessCanteen(user, canteenId, ...roles),
    getUserCanteenIds: (...roles) => getUserCanteenIds(user, ...roles),
    getDefaultCanteenId: (preferredRoles) => getDefaultCanteenId(user, preferredRoles),
    isAdmin,
    isCanteenManager,
    isCanteenAssistant,
    isCanteenStaff,
    isEmployee,
    isCanteenWorker,
    canManageMenu,
    canApproveDayMenu,
    canManageWallet,
    canServeBookings,
    primaryRole,
  }
}
