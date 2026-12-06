/**
 * Navigation configuration per role with Category and Icon identifiers.
 * Role codes used (from backend):
 *   SYSTEM : ADMIN, CTNMGR
 *   CANTEEN: CTNMGR (manager), CTNAST (assistant), CTNSTF (kiosk/staff)
 *   OTHER  : EMPLOYEE (derived — any logged-in user with a CUSTOMER record but no canteen roles)
 */

import { WALLET_CUST_TYPES, PERM_CUST_TYPES } from '../utils/roles';

export const ADMIN_NAV = [
  { key: 'kiosk-devices', label: 'Kiosk Terminal Fleet', category: 'admin', icon: 'ComputerDesktopIcon' },
  { key: 'canteen-facilities', label: 'Canteen Facilities', category: 'admin', icon: 'BuildingOffice2Icon' },
  { key: 'identity', label: 'Role & Access Governance', category: 'admin', icon: 'ShieldCheckIcon' },
  { key: 'level-mappings', label: 'Approver Levels', category: 'admin', icon: 'ShieldCheckIcon' },
  { key: 'holidays', label: 'Canteen Holidays', category: 'admin', icon: 'CalendarDaysIcon' },
]

export const CANTEEN_MANAGER_NAV = [
  // Operations
  { key: 'dashboard', label: 'Operations Dashboard', category: 'operations', icon: 'Squares2X2Icon' },
  { key: 'bookings', label: 'Bookings Monitor', category: 'operations', icon: 'TicketIcon' },
  { key: 'official-bookings', label: 'Official Bookings Monitor', category: 'operations', icon: 'CheckBadgeIcon' },
  { key: 'official-kitchen-prep', label: 'Official Kitchen Prep', category: 'operations', icon: 'FireIcon' },

  // Menu & Planning
  { key: 'catalog', label: 'Menu Catalog', category: 'menu', icon: 'BookOpenIcon' },
  { key: 'official-services', label: 'Official Services', category: 'menu', icon: 'CubeIcon' },
  // { key: 'menu-templates', label: 'Menu Templates', category: 'menu', icon: 'RectangleStackIcon' },
  { key: 'services', label: 'Service Slots', category: 'menu', icon: 'ClockIcon' },
  { key: 'dayslots', label: 'Day Slots', category: 'menu', icon: 'CalendarIcon' },
  { key: 'daymenu', label: 'Menu Planner', category: 'menu', icon: 'ClipboardDocumentCheckIcon', hasBadge: true, badgeKey: 'pendingMenus' },
  { key: 'bulk-menu', label: 'Bulk Menu Creator', category: 'menu', icon: 'QueueListIcon' },
  { key: 'menu-monitor', label: 'Weekly Menu Monitor', category: 'menu', icon: 'EyeIcon' },

  // Terminals & Kiosks
  { key: 'kiosk/serving-terminal', label: 'Serving Terminal', category: 'terminals', icon: 'ComputerDesktopIcon' },

  // Finance & Admin
  { key: 'pricing', label: 'Pricing', category: 'finance', icon: 'CurrencyRupeeIcon' },
  { key: 'wallet', label: 'Wallet Management', category: 'finance', icon: 'WalletIcon', hasBadge: true, badgeKey: 'pendingWithdrawals' },
  { key: 'reports/payroll', label: 'Monthly Payroll', category: 'finance', icon: 'DocumentChartBarIcon' },
  { key: 'holidays', label: 'Canteen Holidays', category: 'finance', icon: 'CalendarDaysIcon' },
]

export const CANTEEN_ASSISTANT_NAV = [
  // Operations
  { key: 'dashboard', label: 'Operations Dashboard', category: 'operations', icon: 'Squares2X2Icon' },
  { key: 'bookings', label: 'Bookings Monitor', category: 'operations', icon: 'TicketIcon' },
  { key: 'official-kitchen-prep', label: 'Official Kitchen Prep', category: 'operations', icon: 'FireIcon' },

  // Menu & Planning
  { key: 'catalog', label: 'Menu Catalog', category: 'menu', icon: 'BookOpenIcon' },
  // { key: 'menu-templates', label: 'Menu Templates', category: 'menu', icon: 'RectangleStackIcon' },
  { key: 'services', label: 'Service Slots', category: 'menu', icon: 'ClockIcon' },
  { key: 'dayslots', label: 'Day Calendar Slots', category: 'menu', icon: 'CalendarIcon' },
  { key: 'daymenu', label: 'Menu Planner', category: 'menu', icon: 'ClipboardDocumentCheckIcon', hasBadge: true, badgeKey: 'pendingMenus' },
  { key: 'bulk-menu', label: 'Bulk Menu Creator', category: 'menu', icon: 'QueueListIcon' },
  { key: 'menu-monitor', label: 'Weekly Menu Monitor', category: 'menu', icon: 'EyeIcon' },

  // Terminals
  { key: 'kiosk/serving-terminal', label: 'Serving Terminal', category: 'terminals', icon: 'ComputerDesktopIcon' },

  // Finance & Reports
  { key: 'reports/payroll', label: 'Monthly Payroll', category: 'finance', icon: 'DocumentChartBarIcon' },
]

export const CANTEEN_STAFF_NAV = [
  { key: 'dashboard', label: 'Operations Dashboard', category: 'operations', icon: 'Squares2X2Icon' },
  { key: 'official-kitchen-prep', label: 'Official Kitchen Prep', category: 'operations', icon: 'FireIcon' },
  { key: 'kiosk/serving-terminal', label: 'Serving Terminal', category: 'terminals', icon: 'ComputerDesktopIcon' },
  { key: 'bookings', label: 'Bookings Monitor', category: 'operations', icon: 'TicketIcon' },
]

export const EMPLOYEE_NAV = [
  { key: 'home', label: 'Employee Portal', category: 'employee', icon: 'HomeIcon' },
  { key: 'prebooking', label: 'Pre-Book Meals', category: 'employee', icon: 'ShoppingBagIcon' },
  { key: 'mybookings', label: 'Booking History', category: 'employee', icon: 'ClockIcon' },
]

export const EMPLOYEE_OFFICIAL_EXTRA = [
  { key: 'official-booking', label: 'Official Request', category: 'employee', icon: 'SparklesIcon' },
  { key: 'my-official-bookings', label: 'My Official Requests', category: 'employee', icon: 'DocumentTextIcon' },
  { key: 'official-approvals', label: 'Assigned Approvals', category: 'employee', icon: 'ClipboardDocumentCheckIcon' },
]

export const EMPLOYEE_CONTRACT_EXTRA = [
  { key: 'my-wallet', label: 'My Wallet', category: 'employee', icon: 'CreditCardIcon' },
]

export const CATEGORY_LABELS = {
  operations: 'Operations & Live',
  menu: 'Menu Planning & Catalog',
  terminals: 'Serving & Terminals',
  finance: 'Tariffs & Wallet',
  admin: 'Administration',
  employee: 'Employee Services',
  analytics: 'Analytics & Insights',
}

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
