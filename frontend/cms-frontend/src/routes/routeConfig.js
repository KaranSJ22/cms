/**
 * Navigation configuration per role with Category and Icon identifiers.
 * Role codes used (from backend):
 *   SYSTEM : ADMIN, CTNMGR
 *   CANTEEN: CTNMGR (manager), CTNAST (assistant), CTNSTF (kiosk/staff)
 *   OTHER  : EMPLOYEE (derived — any logged-in user with a CUSTOMER record but no canteen roles)
 */

import { WALLET_CUST_TYPES, PERM_CUST_TYPES } from '../utils/roles';
import { NAV_CONTENT } from '../config/siteContent';

const T = NAV_CONTENT.TAB_LABELS;

export const ADMIN_NAV = [
  { key: 'kiosk-devices', label: T['kiosk-devices'], category: 'admin', icon: 'ComputerDesktopIcon' },
  { key: 'canteen-facilities', label: T['canteen-facilities'], category: 'admin', icon: 'BuildingOffice2Icon' },
  { key: 'identity', label: T.identity, category: 'admin', icon: 'ShieldCheckIcon' },
  { key: 'level-mappings', label: T['level-mappings'], category: 'admin', icon: 'ShieldCheckIcon' },
  { key: 'holidays', label: T.holidays, category: 'admin', icon: 'CalendarDaysIcon' },
]

export const CANTEEN_MANAGER_NAV = [
  // Operations
  { key: 'dashboard', label: T.dashboard, category: 'operations', icon: 'Squares2X2Icon' },
  { key: 'bookings', label: T.bookings, category: 'operations', icon: 'TicketIcon' },
  { key: 'official-bookings', label: T['official-bookings'], category: 'operations', icon: 'CheckBadgeIcon' },
  { key: 'official-kitchen-prep', label: T['official-kitchen-prep'], category: 'operations', icon: 'FireIcon' },

  // Menu & Planning
  { key: 'catalog', label: T.catalog, category: 'menu', icon: 'BookOpenIcon' },
  { key: 'official-services', label: T['official-services'], category: 'menu', icon: 'CubeIcon' },
  { key: 'services', label: T.services, category: 'menu', icon: 'ClockIcon' },
  { key: 'dayslots', label: T.dayslots, category: 'menu', icon: 'CalendarIcon' },
  { key: 'daymenu', label: T.daymenu, category: 'menu', icon: 'ClipboardDocumentCheckIcon', hasBadge: true, badgeKey: 'pendingMenus' },
  { key: 'bulk-menu', label: T['bulk-menu'], category: 'menu', icon: 'QueueListIcon' },
  { key: 'menu-monitor', label: T['menu-monitor'], category: 'menu', icon: 'EyeIcon' },

  // Terminals & Kiosks
  { key: 'kiosk/serving-terminal', label: T['kiosk/serving-terminal'], category: 'terminals', icon: 'ComputerDesktopIcon' },

  // Finance & Admin
  { key: 'pricing', label: T.pricing, category: 'finance', icon: 'CurrencyRupeeIcon' },
  { key: 'wallet', label: T.wallet, category: 'finance', icon: 'WalletIcon', hasBadge: true, badgeKey: 'pendingWithdrawals' },
  { key: 'reports/payroll', label: T['reports/payroll'], category: 'finance', icon: 'DocumentChartBarIcon' },
  { key: 'holidays', label: T.holidays, category: 'finance', icon: 'CalendarDaysIcon' },
]

export const CANTEEN_ASSISTANT_NAV = [
  // Operations
  { key: 'dashboard', label: T.dashboard, category: 'operations', icon: 'Squares2X2Icon' },
  { key: 'bookings', label: T.bookings, category: 'operations', icon: 'TicketIcon' },
  { key: 'official-kitchen-prep', label: T['official-kitchen-prep'], category: 'operations', icon: 'FireIcon' },

  // Menu & Planning
  { key: 'catalog', label: T.catalog, category: 'menu', icon: 'BookOpenIcon' },
  { key: 'services', label: T.services, category: 'menu', icon: 'ClockIcon' },
  { key: 'dayslots', label: T['dayslots-assistant'], category: 'menu', icon: 'CalendarIcon' },
  { key: 'daymenu', label: T.daymenu, category: 'menu', icon: 'ClipboardDocumentCheckIcon', hasBadge: true, badgeKey: 'pendingMenus' },
  { key: 'bulk-menu', label: T['bulk-menu'], category: 'menu', icon: 'QueueListIcon' },
  { key: 'menu-monitor', label: T['menu-monitor'], category: 'menu', icon: 'EyeIcon' },

  // Terminals
  { key: 'kiosk/serving-terminal', label: T['kiosk/serving-terminal'], category: 'terminals', icon: 'ComputerDesktopIcon' },

  // Finance & Reports
  { key: 'reports/payroll', label: T['reports/payroll'], category: 'finance', icon: 'DocumentChartBarIcon' },
]

export const CANTEEN_STAFF_NAV = [
  { key: 'dashboard', label: T.dashboard, category: 'operations', icon: 'Squares2X2Icon' },
  { key: 'official-kitchen-prep', label: T['official-kitchen-prep'], category: 'operations', icon: 'FireIcon' },
  { key: 'kiosk/serving-terminal', label: T['kiosk/serving-terminal'], category: 'terminals', icon: 'ComputerDesktopIcon' },
  { key: 'bookings', label: T.bookings, category: 'operations', icon: 'TicketIcon' },
]

export const EMPLOYEE_NAV = [
  { key: 'home', label: T.home, category: 'employee', icon: 'HomeIcon' },
  { key: 'prebooking', label: T.prebooking, category: 'employee', icon: 'ShoppingBagIcon' },
  { key: 'mybookings', label: T.mybookings, category: 'employee', icon: 'ClockIcon' },
]

export const EMPLOYEE_OFFICIAL_EXTRA = [
  { key: 'official-booking', label: T['official-booking'], category: 'employee', icon: 'SparklesIcon' },
  { key: 'my-official-bookings', label: T['my-official-bookings'], category: 'employee', icon: 'DocumentTextIcon' },
  { key: 'official-approvals', label: T['official-approvals'], category: 'employee', icon: 'ClipboardDocumentCheckIcon' },
]

export const EMPLOYEE_CONTRACT_EXTRA = [
  { key: 'my-wallet', label: T['my-wallet'], category: 'employee', icon: 'CreditCardIcon' },
]

export const CATEGORY_LABELS = NAV_CONTENT.CATEGORY_LABELS

/**
 * Returns the nav tabs for the current user based on their role codes.
 * @param {object} perms — from usePermissions()
 * @param {object} user  — from useAuth()
 * @param {object} customer — from useAuth()
 * @param {object} badges — { pendingMenus, pendingWithdrawals }
 */
export function getNavTabs(perms, user, customer, badges = {}) {
  let base = []

  if (perms.isAdmin) {
    base.push(...ADMIN_NAV)
  }

  if (perms.isCanteenManager) {
    base.push(...CANTEEN_MANAGER_NAV)
  } else if (perms.isCanteenAssistant) {
    base.push(...CANTEEN_ASSISTANT_NAV)
  } else if (perms.isCanteenStaff) {
    base.push(...CANTEEN_STAFF_NAV)
  }

  // Employee tabs
  if (perms.isEmployee || base.length === 0) {
    base.push(...EMPLOYEE_NAV)

    // Permanent employee tabs (Official booking & approvals)
    const isPermanent =
      PERM_CUST_TYPES.includes(customer?.CTYPECODE) ||
      PERM_CUST_TYPES.includes(user?.CTYPECODE) ||
      (!customer?.CTYPECODE && !perms.isCanteenWorker);

    if (isPermanent) {
      base.push(...EMPLOYEE_OFFICIAL_EXTRA);
    }

    // Contract employees & Visitors get a wallet tab
    const isEligibleCustomer =
      WALLET_CUST_TYPES.includes(customer?.CTYPECODE) ||
      WALLET_CUST_TYPES.includes(user?.CTYPECODE);

    if (isEligibleCustomer) {
      base.push(...EMPLOYEE_CONTRACT_EXTRA);
    }
  } else {
    // If user is Canteen Worker or Admin, but is also a permanent employee, they can view assigned approvals
    const isPermanentOfficer =
      PERM_CUST_TYPES.includes(customer?.CTYPECODE) ||
      PERM_CUST_TYPES.includes(user?.CTYPECODE);

    if (isPermanentOfficer) {
      base.push({ key: 'official-approvals', label: 'Assigned Approvals', category: 'employee', icon: 'ClipboardDocumentCheckIcon' });
    }
  }

  base.push({ key: 'analytics', label: 'Analytics & Charts', category: 'analytics', icon: 'ChartBarSquareIcon' })
  base.push({ key: 'profile', label: T.profile || 'My Profile', category: 'general', icon: 'UserCircleIcon' })

  return base.map(tab => ({
    ...tab,
    badge: tab.hasBadge ? (badges[tab.badgeKey] ?? 0) : 0,
  }))
}

/** Default landing tab key for a given role */
export function getDefaultTab(perms) {
  if (perms.isAdmin && !perms.isCanteenWorker) return 'kiosk-devices'
  if (perms.isCanteenWorker) return 'dashboard'
  return 'home'
}
