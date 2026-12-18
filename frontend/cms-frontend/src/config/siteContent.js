/**
 * @fileoverview Centralized static text, organization branding, navigation labels,
 * status labels, and page headers for the ISRO HSFC Canteen Mitra web portal.
 *
 * Future maintainers can update any organization name, header, title, subtitle,
 * badge, or shared UI label in this single file without hunting through JSX pages.
 */

export const ORG_BRANDING = {
  hindiOrgName: 'भारतीय अंतरिक्ष अनुसंधान संगठन',
  englishOrgName: 'Indian Space Research Organisation',
  hindiCentreName: 'मानव अंतरिक्ष उड़ान केंद्र',
  centreShortCode: 'ISRO — HSFC',
  centreCompactCode: 'ISRO-HSFC CMS',
  centreBadgeLabel: 'HSFC · Human Space Flight Centre',
  centreSubtitle: 'Human Space Flight Centre · Bengaluru',
  centreHeaderLine: 'HSFC • Human Space Flight Centre',
  appName: 'Canteen Mitra',
  appTitleSuffix: 'Canteen Mitra — ISRO HSFC',
  appTagline: '(CMS)',
  logoPath: '/assets/logo.png',
  logoAlt: 'ISRO Official Logo',
  intranetLabel: 'ISRO-HSFC Intranet',
  intranetTooltip: 'ISRO HSFC Intranet',
  portalLabel: 'CMS Portal',
  authorizedNetworkNotice: 'Authorized Personnel Only · Official ISRO HSFC Network',
  maintainerCredit: 'Deployed and maintained by MISD/HSFC',
  ssoBadge: 'ISRO - HSFC CENTRAL SSO',
  ssoGatewayTitle: 'ISRO Central SSO Gateway',
  ssoGatewayDescription:
    'Log in once at the central identity portal to access all ISRO applications seamlessly.',
  ssoLaunchLabel: 'Launch ISRO SSO Portal',
  ssoReturnLabel: 'Return to ISRO SSO Portal',
};

export const NAV_CONTENT = {
  CATEGORY_LABELS: {
    operations: 'Operations & Live',
    menu: 'Menu Planning & Catalog',
    terminals: 'Serving & Terminals',
    finance: 'Tariffs & Wallet',
    admin: 'Administration',
    employee: 'Employee Services',
    analytics: 'Analytics & Insights',
    general: 'Account & Profile',
  },
  TAB_LABELS: {
    'kiosk-devices': 'Kiosk Terminal Fleet',
    'canteen-facilities': 'Canteen Facilities',
    identity: 'People & Access',
    'level-mappings': 'Approver Levels',
    holidays: 'Canteen Holidays',
    dashboard: 'Operations Dashboard',
    bookings: 'Bookings Monitor',
    'official-bookings': 'Official Bookings Monitor',
    'official-kitchen-prep': 'Official Kitchen Prep',
    catalog: 'Menu Catalog',
    'official-services': 'Official Services',
    services: 'Service Slots',
    dayslots: 'Day Slots',
    'dayslots-assistant': 'Day Calendar Slots',
    daymenu: 'Menu Planner',
    'bulk-menu': 'Bulk Menu Creator',
    'menu-monitor': 'Weekly Menu Monitor',
    'kiosk/serving-terminal': 'Serving Terminal',
    pricing: 'Pricing',
    wallet: 'Wallet Management',
    'reports/payroll': 'Monthly Payroll',
    home: 'Employee Portal',
    prebooking: 'Pre-Book Meals',
    mybookings: 'Booking History',
    'official-booking': 'Official Request',
    'my-official-bookings': 'My Official Requests',
    'official-approvals': 'Assigned Approvals',
    'my-wallet': 'My Wallet',
    profile: 'My Profile',
    analytics: 'Analytics & Charts',
  },
};

export const STATUS_LABELS = {
  CRT: 'Active',
  ACTIVE: 'Active',
  SRV: 'Served',
  SERVED: 'Served',
  CAN: 'Cancelled',
  CANCELLED: 'Cancelled',
  NSH: 'No Show',
  PEN: 'Pending',
  PENDING: 'Pending',
  APP: 'Approved',
  APPROVED: 'Approved',
  REJ: 'Rejected',
  REJECTED: 'Rejected',
  DFT: 'Draft',
  SUB: 'Submitted',
  PUB: 'Published',
  PUBLISHED: 'Published',
};

export const PAGE_HEADERS = {
  analytics: {
    tabTitle: 'Analytics & Performance Charts',
    badge: 'CAMPUS ANALYTICS • REAL-TIME INSIGHTS',
    badgeVariant: 'orange',
    title: 'Analytics & Performance Charts',
    subtitle:
      'Explore booking trends, meal demand, wallet cashflow, capacity utilization, and kiosk throughput across campus canteens.',
  },
  bookings: {
    tabTitle: 'Bookings Monitor',
    badge: 'MONITORING & AUDIT',
    badgeVariant: 'orange',
    title: 'Bookings Monitor',
    subtitle: 'Live audit of advance meal reservations, serving status, and order details.',
  },
  kitchenPrep: {
    tabTitle: 'Kitchen Preparation',
    badge: 'KITCHEN OPERATIONS',
    badgeVariant: 'orange',
    title: 'Kitchen Preparation',
    subtitle: 'Live aggregate metrics of ordered vs served items for the active service slot.',
  },
  mybookings: {
    tabTitle: 'Booking History',
    badge: 'EMPLOYEE SERVICES',
    badgeVariant: 'orange',
    title: 'Booking History',
    subtitle: 'Comprehensive log of your meal reservations, monthly expenditure, and service records.',
  },
  prebooking: {
    tabTitle: 'Pre-Book Meals',
    badge: 'EMPLOYEE MEAL RESERVATION',
    badgeVariant: 'orange',
    title: 'Pre-Book Meals',
    subtitle: 'Plan ahead, reserve weekly passes, or schedule advance dining.',
  },
  'canteen-facilities': {
    tabTitle: 'Canteen Infrastructure',
    badge: 'CANTEEN FACILITIES',
    badgeVariant: 'orange',
    title: 'Canteen Infrastructure',
    subtitle: 'Manage dining facilities, locations, and operational status.',
  },
  dashboard: {
    tabTitle: 'Operations Dashboard',
    badge: 'OPERATIONAL DASHBOARD',
    badgeVariant: 'orange',
    title: 'Operations Dashboard',
    subtitle: 'Live preparation metrics, meal counter fulfillment status, and pending approvals.',
  },
  home: {
    tabTitle: 'Employee Portal',
    badge: 'ISRO HSFC CANTEEN PORTAL',
    badgeVariant: 'orange',
    title: 'Employee Portal',
    subtitle: 'Track your daily meal reservations, check serving counters, and schedule advance bookings.',
  },
  'bulk-menu': {
    tabTitle: 'Bulk Menu Creator',
    badge: 'PLANNING & SCHEDULE',
    badgeVariant: 'orange',
    title: 'Bulk Menu Creator (7-Day Horizon)',
    subtitle:
      'Configure items for Monday through Sunday (7 days). Any holidays in between are automatically skipped unless overridden. Set serving hours and menu items for the entire week.',
  },
  daymenu: {
    tabTitle: 'Day Menu Planner',
    badge: 'MENU PLANNING & CATALOG',
    badgeVariant: 'orange',
    title: 'Day Menu Planner',
    subtitle: 'Streamlined UX to manage, approve, and publish complete day slot menus.',
  },
  'menu-monitor': {
    tabTitle: 'Weekly Menu Monitor',
    badge: 'MENU PLANNING & CATALOG',
    badgeVariant: 'orange',
    title: 'Weekly Menu Monitor',
    subtitle:
      'Live inspection of scheduled dishes, serving hours, pricing, and availability across all services for the week.',
  },
  dayslots: {
    tabTitle: 'Day Slots',
    badge: 'MENU PLANNING & CATALOG',
    badgeVariant: 'orange',
    title: 'Day Slots',
    subtitle: 'Schedule services for specific canteens on specific dates.',
  },
  holidays: {
    tabTitle: 'Canteen Holiday Calendar',
    badge: 'ADMINISTRATION',
    badgeVariant: 'orange',
    title: 'Canteen Holiday Calendar',
    subtitle: 'Gazetted national holidays, restricted holidays, and planned canteen closure schedules.',
  },
  identity: {
    tabTitle: 'People & Access',
    badge: 'SECURITY & GOVERNANCE',
    badgeVariant: 'orange',
    title: 'People & Access',
    subtitle: 'Manage employee and visitor accounts, system roles and canteen assignments.',
  },
  'kiosk-devices': {
    tabTitle: 'Kiosk Terminal Fleet Management',
    badge: 'HARDWARE & KIOSKS',
    badgeVariant: 'orange',
    title: 'Kiosk Terminal Fleet Management',
    subtitle: 'Physical hardware terminals, self-service kiosks, and counter devices across ISRO campus canteens.',
  },
  catalog: {
    tabTitle: 'Menu Catalog',
    badge: 'MENU PLANNING & CATALOG',
    badgeVariant: 'orange',
    title: 'Menu Catalog',
    subtitle: 'Manage your global food and beverage offerings and service associations.',
  },
  'menu-templates': {
    tabTitle: 'Menu Templates',
    badge: 'MENU PLANNING',
    badgeVariant: 'orange',
    title: 'Menu Templates',
    subtitle: 'Configure reusable meal templates by service and weekday, and generate week menus in bulk.',
  },
  'official-approvals': {
    tabTitle: 'Assigned Official Approvals',
    badge: 'GOVERNANCE & AUDIT',
    badgeVariant: 'orange',
    title: 'Assigned Official Approvals',
    subtitle: 'Review and approve official catering requests assigned to you by permanent employees.',
  },
  'level-mappings': {
    tabTitle: 'Official Approver Level Configuration',
    badge: 'ADMINISTRATION',
    badgeVariant: 'orange',
    title: 'Official Approver Level Configuration',
    subtitle: 'Map employee grade levels to L1 and L2 approver tiers for official VIP & meeting requests.',
  },
  'my-official-bookings': {
    tabTitle: 'Official Catering Bookings',
    badge: 'OFFICIAL REQUESTS',
    badgeVariant: 'orange',
    title: 'Official Catering Bookings',
    subtitle: 'Manage official requests for meetings, VIP delegations, and departmental seminars.',
  },
  'official-booking': {
    tabTitle: 'Official Meeting & Event Catering',
    badge: 'OFFICIAL CATERING REQUEST',
    badgeVariant: 'orange',
    title: 'Official Meeting & Event Catering',
    subtitle:
      'Submit an official catering booking for your division or official meeting. Requires designated Officer L1/L2 approval and Canteen confirmation.',
  },
  'official-bookings': {
    tabTitle: 'Official Bookings Monitor',
    badge: 'MONITORING & AUDIT',
    badgeVariant: 'orange',
    title: 'Official Bookings Monitor',
    subtitle: 'Review requests approved by departmental officers and provide final canteen confirmation.',
  },
  'official-kitchen-prep': {
    tabTitle: 'Official Kitchen Prep & Schedule',
    badge: 'OPERATIONAL PREPARATION',
    badgeVariant: 'orange',
    title: 'Official Kitchen Prep & Schedule',
    subtitle: 'Consolidated kitchen cooking batch quantities & event delivery timeline for confirmed catering orders.',
  },
  'official-services': {
    tabTitle: 'Official Services & Combos',
    badge: 'OFFICIAL SERVICES',
    badgeVariant: 'orange',
    title: 'Official Services & Combos',
    subtitle: 'Configure official catering categories, predefined combo bundles, and lead-time cutoffs.',
  },
  pricing: {
    tabTitle: 'Menu Item Pricing',
    badge: 'TARIFFS & RATE MASTER',
    badgeVariant: 'orange',
    title: 'Menu Item Pricing',
    subtitle: 'Configure, schedule, and inspect multi-tier category rates.',
  },
  kitchenSummary: {
    tabTitle: 'Kitchen Production Summary',
    badge: 'REPORTS & AUDIT',
    badgeVariant: 'orange',
    title: 'Kitchen Production Summary',
    subtitle: 'Detailed meal and dish summary reports by canteen, date, and service.',
  },
  'reports/payroll': {
    tabTitle: 'Monthly Payroll Deduction Report',
    badge: 'ACCOUNTS & BILLING MODULE • SALARY RECOVERY',
    badgeVariant: 'orange',
    title: 'Monthly Payroll Deduction Report',
    subtitle: 'Monthly meal bookings, canteen usage, and deduction amounts for Permanent & Other Centre Employees.',
  },
  services: {
    tabTitle: 'Global Services',
    badge: 'MENU PLANNING & CATALOG',
    badgeVariant: 'orange',
    title: 'Global Services',
    subtitle: 'Manage reusable canteen services (e.g., Breakfast, Lunch) and their default timing windows.',
  },
  'my-wallet': {
    tabTitle: 'My Wallet & Statement',
    badge: 'PREPAID CANTEEN ACCOUNT',
    badgeVariant: 'emerald',
    title: 'My Wallet & Statement',
    subtitle: 'Check your available meal credits, audit recent transactions, or submit cash withdrawal requests.',
  },
  wallet: {
    tabTitle: 'Canteen Wallet Console',
    badge: 'TARIFFS & WALLET',
    badgeVariant: 'orange',
    title: 'Canteen Wallet Console',
    subtitle: 'Cash top-ups, balance oversight, and withdrawal approvals for Contract Employees & Visitors.',
  },
  profile: {
    tabTitle: 'My Profile & Preferences',
    badge: 'ACCOUNT SETTINGS',
    badgeVariant: 'orange',
    title: 'My Profile & Preferences',
    subtitle: 'View your account details and update your default canteen preference.',
  },
};

export const COMMON_TEXT = {
  signOut: 'Sign out',
  refresh: 'Refresh',
  print: 'Print',
  save: 'Save',
  cancel: 'Cancel',
  submit: 'Submit',
  loading: 'Loading...',
};

/**
 * Looks up configured page header metadata for a given `pageKey`.
 *
 * @param {string} [pageKey] - Key in `PAGE_HEADERS`
 * @returns {{ tabTitle?: string, badge?: string, badgeVariant?: string, title?: string, subtitle?: string }}
 */
export function getPageHeaderContent(pageKey) {
  return (pageKey && PAGE_HEADERS[pageKey]) || {};
}
