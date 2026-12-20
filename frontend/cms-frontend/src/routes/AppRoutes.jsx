import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { lazy, Suspense } from 'react'
// Layouts
import AppLayout from '../layouts/AppLayout'
import AuthLayout from '../layouts/AuthLayout'
import ProtectedRoute from './ProtectedRoute'
import { useAuth } from '../hooks/useAuth'
import { usePermissions } from '../hooks/usePermissions'
import { getDefaultTab } from './routeConfig'
import { ROLES, STAFF_ROLES, PERM_CUST_TYPES, WALLET_CUST_TYPES } from '../utils/roles'

// Lazy-load all pages for code splitting
const ChangePasswordPage = lazy(() => import('../features/auth/pages/ChangePasswordPage'))
const LoginPage         = lazy(() => import('../features/auth/pages/LoginPage'))
const SsoCallbackPage   = lazy(() => import('../features/auth/pages/SsoCallbackPage'))
const ProfilePage       = lazy(() => import('../features/auth/pages/ProfilePage'))

// Canteen pages
const CanteenDashPage   = lazy(() => import('../features/dashboard/CanteenDashboardPage'))
const CatalogPage       = lazy(() => import('../features/menu/pages/MenuCatalogPage'))
const ServicesPage      = lazy(() => import('../features/services/pages/ServicesPage'))
const DaySlotsPage      = lazy(() => import('../features/dayslot/pages/DaySlotsPage'))
const DayMenuPage       = lazy(() => import('../features/daymenu/pages/DayMenuPlannerPage'))
const BulkMenuCreatorPage = lazy(() => import('../features/daymenu/pages/BulkMenuCreatorPage'))
const MenuMonitorPage   = lazy(() => import('../features/daymenu/pages/MenuMonitorPage'))
const BookingsMonitorPage = lazy(() => import('../features/booking/pages/BookingsMonitorPage'))
const PricingPage       = lazy(() => import('../features/pricing/pages/PricingPage'))
const WalletPage        = lazy(() => import('../features/wallet/pages/WalletPage'))
const MonthlyPayrollReportPage = lazy(() => import('../features/reports/pages/MonthlyPayrollReportPage'))
const AnalyticsPage            = lazy(() => import('../features/analytics/pages/AnalyticsPage'))

// SYSADM pages
const KioskDevicesPage      = lazy(() => import('../features/kiosk/pages/KioskDevicesPage'))
const CanteenFacilitiesPage = lazy(() => import('../features/canteen/pages/CanteenFacilitiesPage'))
const IdentityPage          = lazy(() => import('../features/identity/pages/IdentityPage'))
const HolidaysPage          = lazy(() => import('../features/holidays/pages/HolidaysPage'))
const LevelMappingPage      = lazy(() => import('../features/officialrequest/pages/LevelMappingPage'))

// Official Request pages
const OfficialBookingPage         = lazy(() => import('../features/officialrequest/pages/OfficialBookingPage'))
const MyOfficialBookingsPage      = lazy(() => import('../features/officialrequest/pages/MyOfficialBookingsPage'))
const AssignedApprovalsPage       = lazy(() => import('../features/officialrequest/pages/AssignedApprovalsPage'))
const OfficialServicesManagerPage = lazy(() => import('../features/officialrequest/pages/OfficialServicesManagerPage'))
const OfficialBookingsMonitorPage = lazy(() => import('../features/officialrequest/pages/OfficialBookingsMonitorPage'))
const OfficialKitchenPrepPage     = lazy(() => import('../features/officialrequest/pages/OfficialKitchenPrepPage'))

// Kiosk / Terminal pages
const KioskBootResolver    = lazy(() => import('../features/kiosk/pages/KioskBootResolver'))
const ServingTerminalPage  = lazy(() => import('../features/kiosk/pages/ServingTerminalPage'))

// Employee pages
const EmployeeHomePage  = lazy(() => import('../features/dashboard/EmployeeHomePage'))
const PreBookingPage    = lazy(() => import('../features/booking/pages/PreBookingPage'))
const MyBookingsPage    = lazy(() => import('../features/booking/pages/MyBookingsPage'))
const EmpWalletPage     = lazy(() => import('../features/wallet/pages/EmployeeWalletPage'))

function LandingRedirect() {
  const perms = usePermissions()
  const defaultTab = getDefaultTab(perms)
  return <Navigate to={`/${defaultTab}`} replace />
}

function PageSuspense({ children }) {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center">
        <div className="w-7 h-7 rounded-full border-2 border-orange-500 border-t-transparent animate-spin" />
      </div>
    }>
      {children}
    </Suspense>
  )
}

export default function AppRoutes() {
  const { user } = useAuth()
  const location = useLocation()
  if (user?.MUSTCHANGEPWD && location.pathname !== '/change-password') {
    const from = location.pathname === '/login' ? location.state?.from : location
    return <Navigate to="/change-password" state={{ from }} replace />
  }
  return (
    <Routes>
      {/* ── Auth ── */}
      <Route element={<AuthLayout />}>
        <Route path="/change-password" element={
          <ProtectedRoute><PageSuspense><ChangePasswordPage /></PageSuspense></ProtectedRoute>
        } />
        <Route path="/login" element={<PageSuspense><LoginPage /></PageSuspense>} />
      </Route>
      <Route path="/sso/callback" element={<PageSuspense><SsoCallbackPage /></PageSuspense>} />

      {/* ── Protected App ── */}
      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        {/* Canteen worker routes */}
        <Route path="/dashboard" element={
          <ProtectedRoute allowedRoles={STAFF_ROLES}>
            <PageSuspense><CanteenDashPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/catalog" element={
          <ProtectedRoute allowedRoles={[ROLES.CNTMGR, ROLES.CNTAST]}>
            <PageSuspense><CatalogPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/services" element={
          <ProtectedRoute allowedRoles={[ROLES.CNTMGR, ROLES.CNTAST]}>
            <PageSuspense><ServicesPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/dayslots" element={
          <ProtectedRoute allowedRoles={[ROLES.CNTMGR, ROLES.CNTAST]}>
            <PageSuspense><DaySlotsPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/daymenu" element={
          <ProtectedRoute allowedRoles={[ROLES.SYSADM, ROLES.CNTMGR, ROLES.CNTAST]}>
            <PageSuspense><DayMenuPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/bulk-menu"  element={
          <ProtectedRoute allowedRoles={[ROLES.CNTMGR, ROLES.CNTAST]}>
            <PageSuspense><BulkMenuCreatorPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/menu-monitor" element={
          <ProtectedRoute allowedRoles={[ROLES.CNTMGR, ROLES.CNTAST]}>
            <PageSuspense><MenuMonitorPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/kitchen-prep" element={<Navigate to="/dashboard" replace />} />
        <Route path="/bookings" element={
          <ProtectedRoute allowedRoles={STAFF_ROLES}>
            <PageSuspense><BookingsMonitorPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/serving-terminal" element={
          <ProtectedRoute allowedRoles={STAFF_ROLES}>
            <PageSuspense><ServingTerminalPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/official-bookings" element={
          <ProtectedRoute allowedRoles={[ROLES.CNTMGR]}>
            <PageSuspense><OfficialBookingsMonitorPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/official-kitchen-prep" element={
          <ProtectedRoute allowedRoles={STAFF_ROLES}>
            <PageSuspense><OfficialKitchenPrepPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/official-services" element={
          <ProtectedRoute allowedRoles={[ROLES.CNTMGR]}>
            <PageSuspense><OfficialServicesManagerPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/pricing"    element={
          <ProtectedRoute requirePermission="canApproveDayMenu">
            <PageSuspense><PricingPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/wallet"     element={
          <ProtectedRoute requirePermission="canManageWallet">
            <PageSuspense><WalletPage /></PageSuspense>
          </ProtectedRoute>
        } />
        {/* <Route path="/menu-templates" element={
          <ProtectedRoute allowedRoles={[ROLES.CNTMGR, ROLES.CNTAST]}>
            <PageSuspense><MenuTemplatesPage /></PageSuspense>
          </ProtectedRoute>
        } /> */}
        <Route path="/reports/kitchen-summary" element={<Navigate to="/dashboard" replace />} />
        <Route path="/reports/payroll" element={
          <ProtectedRoute allowedRoles={[ROLES.CNTMGR, ROLES.CNTAST]}>
            <PageSuspense><MonthlyPayrollReportPage /></PageSuspense>
          </ProtectedRoute>
        } />
        
        {/* SYSADM routes */}
        <Route path="/kiosk-devices" element={
          <ProtectedRoute allowedRoles={[ROLES.SYSADM]}>
            <PageSuspense><KioskDevicesPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/canteen-facilities" element={
          <ProtectedRoute allowedRoles={[ROLES.SYSADM]}>
            <PageSuspense><CanteenFacilitiesPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/identity"   element={
          <ProtectedRoute allowedRoles={[ROLES.SYSADM]}>
            <PageSuspense><IdentityPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/level-mappings" element={
          <ProtectedRoute allowedRoles={[ROLES.SYSADM]}>
            <PageSuspense><LevelMappingPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/holidays"   element={
          <ProtectedRoute allowedRoles={[ROLES.SYSADM, ROLES.CNTMGR]}>
            <PageSuspense><HolidaysPage /></PageSuspense>
          </ProtectedRoute>
        } />

        {/* Employee routes */}
        <Route path="/home" element={
          <ProtectedRoute requireEmployee>
            <PageSuspense><EmployeeHomePage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/booking"    element={<Navigate to="/prebooking" replace />} />
        <Route path="/prebooking" element={
          <ProtectedRoute requireEmployee>
            <PageSuspense><PreBookingPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/mybookings" element={
          <ProtectedRoute requireEmployee>
            <PageSuspense><MyBookingsPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/official-booking" element={
          <ProtectedRoute allowedCustomerTypes={PERM_CUST_TYPES}>
            <PageSuspense><OfficialBookingPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/my-official-bookings" element={
          <ProtectedRoute allowedCustomerTypes={PERM_CUST_TYPES}>
            <PageSuspense><MyOfficialBookingsPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/official-approvals" element={
          <ProtectedRoute allowedCustomerTypes={PERM_CUST_TYPES}>
            <PageSuspense><AssignedApprovalsPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/my-wallet" element={
          <ProtectedRoute allowedCustomerTypes={WALLET_CUST_TYPES}>
            <PageSuspense><EmpWalletPage /></PageSuspense>
          </ProtectedRoute>
        } />
        <Route path="/wallet/me"  element={<Navigate to="/my-wallet" replace />} />
        <Route path="/profile"    element={<PageSuspense><ProfilePage /></PageSuspense>} />
        <Route path="/analytics"  element={<PageSuspense><AnalyticsPage /></PageSuspense>} />

        {/* Default redirect based on role */}
        <Route index element={<LandingRedirect />} />
      </Route>

      {/* ── Dedicated Hardware Terminals & Kiosks (NO Sidebars) ── */}
      <Route path="/kiosk" element={<PageSuspense><KioskBootResolver /></PageSuspense>} />

      {/* Legacy main-app counter URLs */}
      <Route path="/kiosk/serving-terminal" element={<Navigate to="/serving-terminal" replace />} />
      <Route path="/kiosk/serving" element={<Navigate to="/serving-terminal" replace />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
