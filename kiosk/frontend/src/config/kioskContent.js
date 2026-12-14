/**
 * @fileoverview Centralized static text, terminal labels, and brand copy for the
 * Raspberry Pi Kiosk Touch UI (`kiosk/frontend`).
 *
 * Edit terminal titles, scan prompts, status labels, or brand text in this file
 * without searching across kiosk UI components.
 */

export const KIOSK_CONTENT = {
  brandName: "Canteen Mitra",
  defaultSubtitle: "Canteen Management System",
  selfService: {
    subtitle: "Self-Service Pre-Booking Kiosk",
    deviceBadge: "KIOSK K1",
    switchToStaffLabel: "Staff Counter",
    switchToStaffTooltip: "Switch to Canteen Staff Counter Login",
  },
  counter: {
    badge: "COUNTER",
    title: "Serving Counter",
    scanSubtitle: "Scan Badge or Enter Token",
    servedSuccessTitle: "ORDER SERVED SUCCESSFULLY",
    cancelledTitle: "BOOKING CANCELLED",
    servedReadyLabel: "Ready for next",
    refundProcessedLabel: "Refund Processed",
    onlineLabel: "ONLINE",
    localLabel: "LOCAL",
    offlinePrefix: "OFFLINE",
    noSlotLabel: "No slot active",
    defaultStaffName: "Counter Staff",
    defaultRoleName: "Staff",
  },
};
