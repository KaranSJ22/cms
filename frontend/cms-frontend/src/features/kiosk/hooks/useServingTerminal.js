import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "../../../hooks/useAuth";
import {
  resolveBooking,
  serveBooking,
  serveBookingItem,
  getCounterTodaySlots,
  getCounterCurrentSlot,
} from "../../booking/api/bookingApi";
import { canteenService } from "../../canteen/api/canteenService";
import { formatDate } from "../../../utils/date";
import {
  STAFF_ROLES,
  isSysAdmin,
  hasAnyCanteenRole,
  canAccessCanteen,
  getDefaultCanteenId,
} from "../../../utils/roles";

/**
 * Custom hook to manage the CMS serving terminal state:
 * - Canteen facility selection and discovery
 * - Shift authentication for staff
 * - Meal slot schedules and manual overrides
 * - Employee/login code and booking-number resolution
 * - Booking item / full order dispensing actions
 */
export function useServingTerminal() {
  const { user, activeCanteen, activeCanteenId, setActiveCanteenId, login, logout } = useAuth();

  // Canteen Facility Discovery
  const [canteens, setCanteens] = useState([]);
  const [selectedCanteenId, setSelectedCanteenId] = useState(null);
  const [facilityError, setFacilityError] = useState("");
  const isOperator = isSysAdmin(user) || hasAnyCanteenRole(user, STAFF_ROLES);

  // Shift Login State (if not yet authenticated)
  const [shiftLoginId, setShiftLoginId] = useState("");
  const [shiftPassword, setShiftPassword] = useState("");
  const [shiftLoginLoading, setShiftLoginLoading] = useState(false);
  const [shiftLoginError, setShiftLoginError] = useState(null);

  // Scheduled Slots & Flexible Service Selector State
  const [todaySlots, setTodaySlots] = useState([]);
  const [manualSlotId, setManualSlotId] = useState(null); // null = Auto-detect, number = DAYSLOTID, 'ALL' = Any booking
  const [currentSlot, setCurrentSlot] = useState(null);

  // Scanner & Serving State
  const [identifier, setIdentifier] = useState("");
  const [activeBooking, setActiveBooking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const inputRef = useRef(null);

  // Load only after the staff session is ready. A saved selection may belong to a previous operator.
  useEffect(() => {
    if (!isOperator || user?.MUSTCHANGEPWD) return;
    let cancelled = false;
    canteenService.getCanteens().then((list) => {
      if (cancelled) return;
      const available = list.filter(c =>
        (Number(c.STATUSID) === 10 || c.STATUSCODE === "ACT") &&
        canAccessCanteen(user, c.CANTEENID, STAFF_ROLES)
      );
      setCanteens(available);
      if (!available.length) {
        setFacilityError("No active canteen is assigned to this account.");
        return;
      }
      setFacilityError("");
      const saved = Number(
        localStorage.getItem("cms_serving_terminal_canteen_id") ||
        localStorage.getItem("cms_kiosk_canteen_id")
      );
      const candidates = [saved, activeCanteenId, getDefaultCanteenId(user, STAFF_ROLES)];
      const allowedId = candidates.find(id => available.some(c => Number(c.CANTEENID) === id));
      const id = allowedId || Number(available[0].CANTEENID);
      setSelectedCanteenId(id);
      localStorage.setItem("cms_serving_terminal_canteen_id", String(id));
      if (id !== activeCanteenId) setActiveCanteenId(id);
    }).catch(() => {
      if (!cancelled) setFacilityError("Could not load available canteens. Sign in again to retry.");
    });
    return () => { cancelled = true; };
  }, [isOperator, user, activeCanteenId, setActiveCanteenId]);

  // 2. Fetch today's scheduled meal slots for the selected canteen
  const loadTodaySlots = useCallback(async () => {
    if (!selectedCanteenId) return;
    try {
      const slots = await getCounterTodaySlots(selectedCanteenId);
      setTodaySlots(slots || []);
    } catch (err) {
      console.warn("Could not load today's slots", err);
    }
  }, [selectedCanteenId]);

  useEffect(() => {
    if (user && selectedCanteenId) {
      loadTodaySlots();
    }
  }, [user, selectedCanteenId, loadTodaySlots]);

  // 3. Monitor active meal slot based on current clock time
  const loadCurrentSlot = useCallback(async () => {
    if (!selectedCanteenId) return;
    try {
      const slot = await getCounterCurrentSlot(selectedCanteenId);
      setCurrentSlot(slot || null);
    } catch (err) {
      console.warn("Could not fetch active slot for counter", err);
    }
  }, [selectedCanteenId]);

  useEffect(() => {
    if (user && selectedCanteenId) {
      loadCurrentSlot();
      const interval = setInterval(loadCurrentSlot, 60000);
      return () => clearInterval(interval);
    }
  }, [user, selectedCanteenId, loadCurrentSlot]);

  // Auto-focus input on mount and after actions
  useEffect(() => {
    if (user) {
      inputRef.current?.focus();
    }
  }, [user, activeBooking, error, successMsg]);

  // Authenticate before discovering assigned canteens.
  const handleShiftLogin = async (e) => {
    e.preventDefault();
    if (!shiftLoginId.trim() || !shiftPassword) return;

    setShiftLoginLoading(true);
    setShiftLoginError(null);
    setFacilityError("");

    try {
      const loggedUser = await login(shiftLoginId.trim(), shiftPassword);
      setShiftPassword("");
      if (!isSysAdmin(loggedUser) && !hasAnyCanteenRole(loggedUser, STAFF_ROLES)) {
        logout();
        setShiftLoginError("This terminal requires an active staff, assistant or manager assignment.");
      }
    } catch (err) {
      setShiftLoginError({
        message:
          err.response?.data?.MESSAGE ||
          err.response?.data?.message ||
          "Invalid staff credentials. Please try again.",
        correlationId:
          err.correlationId || err.response?.headers?.["x-correlation-id"],
      });
    } finally {
      setShiftLoginLoading(false);
    }
  };

  const isFutureBookingHeader = (booking) => {
    const bookingDateStr = booking?.HEADER?.SERVICEDATE?.slice(0, 10);
    if (!bookingDateStr) return false;
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    return bookingDateStr > todayStr;
  };

  const isBeforeServiceStart = (booking) => {
    const header = booking?.HEADER || booking;
    const serviceDate = header?.SERVICEDATE?.slice(0, 10);
    const startTime = header?.SLOTSTARTTIME;
    if (!serviceDate || !startTime) return false;

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (serviceDate !== todayStr) return false;

    const [hours, minutes, seconds = 0] = startTime.split(":").map(Number);
    if (![hours, minutes, seconds].every(Number.isFinite)) return false;
    const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    return nowSeconds < hours * 3600 + minutes * 60 + seconds;
  };

  // Resolve booking on scan/enter with flexible slot support
  const handleResolve = async (e) => {
    e?.preventDefault?.();
    if (!identifier.trim() || loading) return;

    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    setActiveBooking(null);

    try {
      const targetDaySlotId =
        manualSlotId === "ALL"
          ? null
          : manualSlotId || currentSlot?.DAYSLOTID || null;

      const data = await resolveBooking(identifier.trim(), {
        canteenId: selectedCanteenId,
        daySlotId: targetDaySlotId,
      });
      setActiveBooking(data);

      const bookingDateStr = data.HEADER.SERVICEDATE?.slice(0, 10);
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      const isFutureBooking = Boolean(bookingDateStr && bookingDateStr > todayStr);

      if (data.HEADER.STATUSCODE === "SRV") {
        const servedTime = data.HEADER.SERVEDON
          ? new Date(data.HEADER.SERVEDON).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
          : "";
        const servedBy =
          data.HEADER.SERVEDBYNAME || `User #${data.HEADER.SERVEDBY}`;
        setSuccessMsg(
          `ℹ️ Notice: This booking was already marked SERVED ${servedTime ? `at ${servedTime}` : ""
          } by ${servedBy}.`
        );
      } else if (isFutureBooking) {
        setError({
          message: `⛔ Future Booking: This order (${data.HEADER.BOOKNO}) is scheduled for ${bookingDateStr}. Dispensing is disabled until the day of service.`,
        });
      } else if (isBeforeServiceStart(data)) {
        const start = data.HEADER.SLOTSTARTTIME?.substring(0, 5);
        setError({
          message: `Service has not started${start ? ` (starts at ${start})` : ""}. Serving is locked until then.`,
        });
      } else if (data.HEADER.ISINWINDOW === 0) {
        const slotName = data.HEADER.SERVNAME || "another meal service";
        const start = data.HEADER.SLOTSTARTTIME
          ? data.HEADER.SLOTSTARTTIME.substring(0, 5)
          : "";
        const end = data.HEADER.SLOTENDTIME
          ? data.HEADER.SLOTENDTIME.substring(0, 5)
          : "";
        setSuccessMsg(
          `Notice: ${slotName} is outside its scheduled window (${start} - ${end}). Late serving is allowed.`
        );
      }
    } catch (err) {
      setError({
        message:
          err.response?.data?.message ||
          err.response?.data?.MESSAGE ||
          "No active booking found for this identifier in this canteen facility.",
        correlationId:
          err.correlationId || err.response?.headers?.["x-correlation-id"],
      });
    } finally {
      setLoading(false);
      setIdentifier("");
    }
  };

  // Serve entire booking
  const handleServeAll = async () => {
    if (!activeBooking?.HEADER?.BOOKID || actionLoading) return;

    if (isFutureBookingHeader(activeBooking)) {
      setError({
        message: `Cannot dispense future booking before scheduled service date (${formatDate(activeBooking.HEADER.SERVICEDATE)}).`,
      });
      return;
    }

    if (isBeforeServiceStart(activeBooking)) {
      setError({ message: "Service has not started yet. Serving is locked until the slot start time." });
      return;
    }

    setActionLoading(true);
    setError(null);

    try {
      await serveBooking(activeBooking.HEADER.BOOKID);
      setSuccessMsg(
        `✓ Booking ${activeBooking.HEADER.BOOKNO} marked as fully SERVED. Operator attribution recorded.`
      );
      setActiveBooking(null);
    } catch (err) {
      setError({
        message:
          err.response?.data?.message ||
          err.response?.data?.MESSAGE ||
          "Failed to mark booking as served.",
        correlationId:
          err.correlationId || err.response?.headers?.["x-correlation-id"],
      });
    } finally {
      setActionLoading(false);
      inputRef.current?.focus();
    }
  };

  // Serve single booking item
  const handleServeItem = async (itemId) => {
    if (!activeBooking?.HEADER?.BOOKID || actionLoading) return;

    if (isFutureBookingHeader(activeBooking)) {
      setError({
        message: `Cannot dispense item from future booking before scheduled date (${formatDate(activeBooking.HEADER.SERVICEDATE)}).`,
      });
      return;
    }

    if (isBeforeServiceStart(activeBooking)) {
      setError({ message: "Service has not started yet. Serving is locked until the slot start time." });
      return;
    }

    setActionLoading(true);
    setError(null);

    try {
      await serveBookingItem(activeBooking.HEADER.BOOKID, itemId);

      setActiveBooking((prev) => {
        if (!prev) return null;
        const updatedItems = prev.ITEMS.map((item) =>
          item.BOOKITEMID === itemId ? { ...item, STATUSCODE: "SRV" } : item
        );
        const allServed = updatedItems.every(
          (item) => item.STATUSCODE === "SRV"
        );
        return {
          ...prev,
          HEADER: {
            ...prev.HEADER,
            STATUSCODE: allServed ? "SRV" : prev.HEADER.STATUSCODE,
          },
          ITEMS: updatedItems,
        };
      });
    } catch (err) {
      setError({
        message:
          err.response?.data?.message ||
          err.response?.data?.MESSAGE ||
          "Failed to mark item as served.",
        correlationId:
          err.correlationId || err.response?.headers?.["x-correlation-id"],
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleClear = () => {
    setActiveBooking(null);
    setError(null);
    setSuccessMsg(null);
    setIdentifier("");
    inputRef.current?.focus();
  };

  const currentCanteenObj =
    canteens.find((c) => c.CANTEENID === selectedCanteenId) ||
    activeCanteen ||
    null;
  const canteenLabel =
    currentCanteenObj?.CANTEENNAME || `Canteen Facility #${selectedCanteenId}`;

  return {
    user,
    logout,
    facilityError: user && !isOperator ? "This account has no serving counter access." : facilityError,
    canteens,
    selectedCanteenId,
    setSelectedCanteenId,
    currentCanteenObj,
    canteenLabel,
    shiftLoginId,
    setShiftLoginId,
    shiftPassword,
    setShiftPassword,
    shiftLoginLoading,
    shiftLoginError,
    handleShiftLogin,
    todaySlots,
    manualSlotId,
    setManualSlotId,
    currentSlot,
    loadTodaySlots,
    loadCurrentSlot,
    identifier,
    setIdentifier,
    activeBooking,
    setActiveBooking,
    loading,
    actionLoading,
    error,
    successMsg,
    inputRef,
    handleResolve,
    handleServeAll,
    handleServeItem,
    handleClear,
    isFutureBookingHeader,
    isBeforeServiceStart,
    setActiveCanteenId,
  };
}
