import { useState, useEffect, useRef, useCallback } from "react";
import { kioskApi } from "../api/kioskApi";

const INACTIVITY_TIMEOUT_MS = 120000; // 2 minutes (120s) auto-logout
const WARNING_TIMEOUT_MS = 105000;    // 1m 45s warning prompt (15s before logout)

export function useSelfServiceKiosk() {
  const [sessionActive, setSessionActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Inactivity Warning State
  const [showInactivityWarning, setShowInactivityWarning] = useState(false);
  const [inactivityRemaining, setInactivityRemaining] = useState(15);

  // Employee Session Data
  const [employeeData, setEmployeeData] = useState(null);
  const [activeTab, setActiveTab] = useState("bookings"); // 'bookings' | 'book_next_day' | 'wallet'

  // Pre-Booking State
  const [targetDate, setTargetDate] = useState("");
  const [availableServices, setAvailableServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [serviceMenu, setServiceMenu] = useState(null);
  const [menuLoading, setMenuLoading] = useState(false);
  const [selectedItems, setSelectedItems] = useState({}); // { [dayMenuId]: qty }
  const [bookingLoading, setBookingLoading] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  // Cancellation State
  const [cancellingId, setCancellingId] = useState(null);

  const watchdogTimerRef = useRef(null);
  const warningTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);

  // Inactivity Watchdog: 2-minute timer with 15-second graceful warning prompt
  const resetWatchdog = useCallback(() => {
    if (watchdogTimerRef.current) clearTimeout(watchdogTimerRef.current);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    setShowInactivityWarning(false);
    setInactivityRemaining(15);

    // Never auto-logout if booking request is in flight
    if (sessionActive && !bookingLoading) {
      // 1. Warning trigger at 105 seconds (15 seconds before logout)
      warningTimerRef.current = setTimeout(() => {
        setShowInactivityWarning(true);
        setInactivityRemaining(15);
        countdownIntervalRef.current = setInterval(() => {
          setInactivityRemaining((prev) => {
            if (prev <= 1) {
              clearInterval(countdownIntervalRef.current);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      }, WARNING_TIMEOUT_MS);

      // 2. Final auto-logout at 120 seconds (2 minutes)
      watchdogTimerRef.current = setTimeout(() => {
        handleEndSession();
      }, INACTIVITY_TIMEOUT_MS);
    }
  }, [sessionActive, bookingLoading]);

  // Keep session active upon user interaction
  const handleContinueSession = useCallback(() => {
    resetWatchdog();
  }, [resetWatchdog]);

  // Comprehensive user activity listener to reset watchdog timer on any interaction
  useEffect(() => {
    if (!sessionActive) return;

    resetWatchdog();

    const handleActivity = () => {
      // Reset only if warning is not currently blocking or if user interacts
      resetWatchdog();
    };
    const events = ["pointerdown", "touchstart", "click", "keydown"];
    events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      if (watchdogTimerRef.current) clearTimeout(watchdogTimerRef.current);
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, [sessionActive, resetWatchdog]);

  const handleEndSession = () => {
    if (watchdogTimerRef.current) clearTimeout(watchdogTimerRef.current);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    const localSession = employeeData?.KIOSK_CUSTOMER_SESSION;
    if (localSession) kioskApi.logoutSelfService(localSession).catch(() => {});
    setShowInactivityWarning(false);
    setSessionActive(false);
    setEmployeeData(null);
    setError(null);
    setSelectedItems({});
    setSelectedService(null);
    setServiceMenu(null);
    setConfirmation(null);
  };

  // Auto-focus input when in idle state
  useEffect(() => {
    if (!sessionActive) {
      handleEndSession();
    }
  }, [sessionActive]);

  // Handle a trusted RFID tap delivered by the local agent's reader event stream.
  const handleScan = async (rfidUid) => {
    const cleanId = String(rfidUid || "").trim().toUpperCase();
    if (!cleanId || loading) return;

    // Check if new badge is scanned while another session is open
    const isCurrentCustomer =
      employeeData?.customer &&
      cleanId === String(employeeData.customer.rfidUid || "").toUpperCase();

    // If session is active and a different badge is tapped during an in-flight booking, guard against disruption
    if (sessionActive && !isCurrentCustomer && bookingLoading) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const oldSession = employeeData?.KIOSK_CUSTOMER_SESSION;
      const res = await kioskApi.scanSelfService(cleanId);
      const payload = res.data?.DATA || res.data;
      if (oldSession) await kioskApi.logoutSelfService(oldSession).catch(() => {});
      setEmployeeData(payload);
      setSessionActive(true);
      // Clear in-progress selections if switching to a new employee
      if (!isCurrentCustomer) {
        setSelectedItems({});
        setSelectedService(null);
        setServiceMenu(null);
        setConfirmation(null);
        setActiveTab("bookings");
      }
      loadNextDayServices();
    } catch (err) {
      setError({
        message:
          err.response?.data?.MESSAGE ||
          err.message ||
          "Card scan failed. Please verify your badge.",
      });
      setTimeout(() => setError(null), 4000);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async ({ LOGINID, PASSWORD }) => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const oldSession = employeeData?.KIOSK_CUSTOMER_SESSION;
      const res = await kioskApi.passwordLoginSelfService({ LOGINID, PASSWORD });
      const payload = res.data?.DATA || res.data;
      if (oldSession) await kioskApi.logoutSelfService(oldSession).catch(() => {});
      setEmployeeData(payload);
      setSessionActive(true);
      setSelectedItems({});
      setSelectedService(null);
      setServiceMenu(null);
      setConfirmation(null);
      setActiveTab("bookings");
      loadNextDayServices();
    } catch (err) {
      setError({
        message: err.response?.data?.MESSAGE || err.message || "Password sign-in failed.",
      });
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Load Tomorrow's Services
  const loadNextDayServices = async () => {
    setServicesLoading(true);
    try {
      const res = await kioskApi.getNextDayServices();
      const payload = res.data?.DATA || res.data;
      setTargetDate(payload.targetDate);
      setAvailableServices(payload.services || []);
    } catch (err) {
      console.error("Failed to load services:", err);
    } finally {
      setServicesLoading(false);
    }
  };

  // Select Meal Service (e.g. Lunch)
  const handleSelectService = async (service) => {
    setSelectedService(service);
    setMenuLoading(true);
    try {
      const res = await kioskApi.getNextDayMenu({
        serviceId: service.serviceId,
      }, employeeData?.KIOSK_CUSTOMER_SESSION);
      const payload = res.data?.DATA || res.data;
      const found = (payload.services || []).find((s) => s.serviceId === service.serviceId);
      setServiceMenu(found || { items: [] });
    } catch (err) {
      console.error("Failed to load menu:", err);
    } finally {
      setMenuLoading(false);
    }
  };

  const handleBackToServices = () => {
    setSelectedService(null);
    setServiceMenu(null);
    setSelectedItems({});
  };

  const handleContinueBookingMore = () => {
    setConfirmation(null);
    setSelectedItems({});
    setSelectedService(null);
    setServiceMenu(null);
    setActiveTab("book_next_day");
    resetWatchdog();
    loadNextDayServices();
  };

  const handleQuantityChange = (dayMenuId, delta) => {
    setSelectedItems((prev) => {
      const current = prev[dayMenuId] || 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[dayMenuId];
        return copy;
      }
      return { ...prev, [dayMenuId]: next };
    });
  };

  // Submit Pre-Booking
  const handleConfirmBooking = async () => {
    if (!employeeData || !selectedService) return;

    const items = Object.entries(selectedItems)
      .filter(([_, qty]) => qty > 0)
      .map(([dayMenuId, qty]) => {
        const dish = serviceMenu?.items?.find((i) => i.dayMenuId === Number(dayMenuId));
        return {
          dayMenuId: Number(dayMenuId),
          menuItemId: dish ? dish.menuItemId : Number(dayMenuId),
          qty,
        };
      });

    if (items.length === 0) return;

    setBookingLoading(true);
    try {
      const res = await kioskApi.bookNextDay({
        SERVICEID: selectedService.serviceId,
        SERVICEDATE: targetDate,
        ITEMS: items,
      }, employeeData.KIOSK_CUSTOMER_SESSION);

      const payload = res.data?.DATA || res.data;
      setConfirmation({
        ...payload,
        serviceName: selectedService.serviceName,
        serviceDate: targetDate,
        customerName: employeeData.customer.displayName,
        loginId: employeeData.customer.loginId,
        itemsSummary: items.map((it) => {
          const dish = serviceMenu?.items?.find((i) => i.dayMenuId === it.dayMenuId);
          return { name: dish ? dish.itemName : "Meal Item", qty: it.qty };
        }),
      });
      const newBooking = {
        bookId: payload.bookingId,
        bookNo: payload.bookNo,
        serviceId: selectedService.serviceId,
        serviceName: selectedService.serviceName,
        serviceDate: payload.serviceDate || targetDate,
        totalAmount: payload.totalAmount,
        syncStatus: payload.isOfflineRecord ? "PENDING" : "CONFIRMED",
        isLocalOutbox: Boolean(payload.isOfflineRecord),
      };
      setEmployeeData((prev) => prev ? {
        ...prev,
        upcomingBookings: [newBooking, ...(prev.upcomingBookings || []).filter(
          (booking) => String(booking.bookId) !== String(newBooking.bookId)
        )],
        wallet: prev.wallet && payload.walletBalance != null
          ? { ...prev.wallet, balance: Number(payload.walletBalance) }
          : prev.wallet,
      } : prev);
      setSelectedItems({});
      handleBackToServices();
    } catch (err) {
      setError({
        message: err.response?.data?.MESSAGE || err.message || "Failed to confirm booking",
      });
      setTimeout(() => setError(null), 5000);
    } finally {
      setBookingLoading(false);
    }
  };

  // Cancel Pre-Booking
  const handleCancelBooking = async (bookId) => {
    if (!employeeData || cancellingId) return;

    setCancellingId(bookId);
    try {
      const response = await kioskApi.cancelBooking({
        BOOKINGID: String(bookId),
      }, employeeData.KIOSK_CUSTOMER_SESSION);
      const payload = response.data?.DATA || response.data;

      // Optimistically update React state immediately:
      // Remove the cancelled booking from upcomingBookings so UI updates without flicker
      setEmployeeData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          upcomingBookings: (prev.upcomingBookings || []).filter(
            (b) => String(b.bookId) !== String(bookId) && String(b.bookNo) !== String(bookId)
          ),
          wallet: prev.wallet && payload?.walletBalance != null
            ? { ...prev.wallet, balance: Number(payload.walletBalance) }
            : prev.wallet,
        };
      });
    } catch (err) {
      setError({
        message: err.response?.data?.MESSAGE || err.message || "Cancellation failed",
      });
      setTimeout(() => setError(null), 4000);
    } finally {
      setCancellingId(null);
    }
  };

  const isServiceBooked = (serviceId) => {
    const list = employeeData?.upcomingBookings || [];
    return list.some(
      (b) =>
        b.serviceId === serviceId &&
        b.serviceDate === targetDate &&
        b.statusCode !== "CAN" &&
        b.syncStatus !== "CANCELLED"
    );
  };

  return {
    sessionActive,
    handleEndSession,
    loading,
    error,
    setError,
    employeeData,
    activeTab,
    setActiveTab,
    targetDate,
    availableServices,
    servicesLoading,
    selectedService,
    serviceMenu,
    menuLoading,
    selectedItems,
    bookingLoading,
    confirmation,
    setConfirmation,
    cancellingId,
    handleScan,
    handlePasswordLogin,
    handleSelectService,
    handleBackToServices,
    handleQuantityChange,
    handleConfirmBooking,
    handleCancelBooking,
    showInactivityWarning,
    inactivityRemaining,
    handleContinueSession,
    handleContinueBookingMore,
    isServiceBooked,
  };
}
