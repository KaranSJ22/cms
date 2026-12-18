import { useState, useEffect, useMemo } from "react";
import { useSearchParams, useOutletContext } from "react-router-dom";
import { useDayMenu } from "../hooks/useDayMenu";
import SingleDayBuilder from "../components/SingleDayBuilder";
import DayMenuTable from "../components/DayMenuTable";
import PendingApprovalsQueue from "../components/PendingApprovalsQueue";
import { useAuth } from "../../../hooks/useAuth";
import { CheckCircleIcon } from "@heroicons/react/24/outline";
import PageHeader from "../../../components/common/PageHeader";
import { DateInput } from "../../../components/ui/DateInput";

import * as servicesApi from "../../services/api/servicesApi";
import { getActiveCanteens, getDaySlots, getDaySlot, createDaySlot, updateDaySlot } from "../../dayslot/api/daySlotsApi";
import { holidayApi } from "../../holidays/api/holidayApi";
import {
  ROLES,
  isSysAdmin,
  hasAnyCanteenRole,
  canAccessCanteen,
  filterAccessibleCanteens,
} from "../../../utils/roles";

export default function DayMenuPlannerPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const outletContext = useOutletContext() || {};
  const setPendingMenusCount = outletContext.setPendingMenus;

  const queryCanteen = searchParams.get("canteen") || searchParams.get("canteenId") || "";
  const queryDate = searchParams.get("date") || "";
  const queryService = searchParams.get("service") || searchParams.get("serviceId") || "";

  const { 
    dayMenus, 
    setDayMenus,
    pendingMenus,
    loading, 
    pendingLoading,
    error, 
    setError,
    fetchDayMenuWorkspace, 
    replaceMenuItems,
    submitMenu,
    approveMenu,
    rejectMenu,
    fetchPendingDayMenus,
  } = useDayMenu();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionLoadingSlotId, setActionLoadingSlotId] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectTargetSlot, setRejectTargetSlot] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [hasAutoSelected, setHasAutoSelected] = useState(false);

  // Context State
  const [canteens, setCanteens] = useState([]);
  const [services, setServices] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [selectedCanteen, setSelectedCanteen] = useState(queryCanteen);
  const [selectedDate, setSelectedDate] = useState(queryDate);
  const [selectedService, setSelectedService] = useState(queryService);
  const [selectedPendingId, setSelectedPendingId] = useState(null);
  const [pendingCanteenFilter, setPendingCanteenFilter] = useState(queryCanteen || "");

  // Sync if URL query parameters change dynamically
  useEffect(() => {
    const qCanteen = searchParams.get("canteen") || searchParams.get("canteenId");
    const qDate = searchParams.get("date");
    const qService = searchParams.get("service") || searchParams.get("serviceId");

    if (qCanteen !== null && qCanteen !== selectedCanteen) setSelectedCanteen(qCanteen);
    if (qDate !== null && qDate !== selectedDate) setSelectedDate(qDate);
    if (qService !== null && qService !== selectedService) setSelectedService(qService);
  }, [searchParams]);
  
  // Timing & Holiday Override State
  const [slotStartTime, setSlotStartTime] = useState("");
  const [slotEndTime, setSlotEndTime] = useState("");
  const [timingUpdating, setTimingUpdating] = useState(false);
  const [timingMessage, setTimingMessage] = useState("");
  const [holidayOverride, setHolidayOverride] = useState(false);

  const [resolvedSlot, setResolvedSlot] = useState(null);
  const [isResolving, setIsResolving] = useState(false);

  // Permissions & Roles
  const isSysAdminUser = isSysAdmin(user);
  const canReviewApprovals = isSysAdminUser || hasAnyCanteenRole(user, ROLES.CNTMGR);
  const isManager = canAccessCanteen(user, selectedCanteen, ROLES.CNTMGR);

  // Build holiday map { 'YYYY-MM-DD': holidayName }
  const holidayMap = useMemo(() => {
    const map = {};
    holidays.forEach(h => {
      const d = (h.HOLIDAYDATE || h.HDATE || '').substring(0, 10);
      if (d) map[d] = h.HOLIDAYNAME || h.DESCRIPTION || 'Holiday';
    });
    return map;
  }, [holidays]);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const isSlotDatePast = Boolean(selectedDate && selectedDate < todayStr);

  const isCurrentDateHoliday = selectedDate ? Boolean(holidayMap[selectedDate]) : false;

  useEffect(() => {
    let cancelled = false

    async function loadInitialData() {
      const [canteenResult, serviceResult, holidayResult] = await Promise.allSettled([
        getActiveCanteens(),
        servicesApi.getServices(),
        holidayApi.getHolidays({ year: new Date().getFullYear() }),
      ])

      if (cancelled) return

      if (canteenResult.status === 'fulfilled') {
        const availableCanteens = filterAccessibleCanteens(user, canteenResult.value || [])
        setCanteens(availableCanteens)
        setSelectedCanteen((current) =>
          availableCanteens.some((canteen) => String(canteen.CANTEENID) === String(current))
            ? current
            : String(availableCanteens[0]?.CANTEENID || '')
        )
        setPendingCanteenFilter((current) =>
          availableCanteens.some((canteen) => String(canteen.CANTEENID) === String(current))
            ? current
            : ''
        )
      } else {
        console.error("Failed to load canteens", canteenResult.reason)
        setError(canteenResult.reason?.response?.data?.MESSAGE || "Failed to load canteens")
      }

      if (serviceResult.status === 'fulfilled') {
        setServices((serviceResult.value || []).filter((s) => s.STATUSCODE === "ACT"))
      } else {
        console.error("Failed to load services", serviceResult.reason)
        setError(serviceResult.reason?.response?.data?.MESSAGE || "Failed to load services")
      }

      if (holidayResult.status === 'fulfilled') {
        const holidayData = holidayResult.value
        const hList = holidayData?.data?.DATA || holidayData?.data || holidayData?.DATA || []
        setHolidays(Array.isArray(hList) ? hList : [])
      } else {
        console.warn("Failed to load holidays for menu planner", holidayResult.reason)
      }
    }

    loadInitialData();
    return () => { cancelled = true }
  }, [user, setError]);

  // Load Pending Menus for Managers/Admins
  useEffect(() => {
    if (canReviewApprovals) {
      fetchPendingDayMenus().catch(console.error);
    }
  }, [canReviewApprovals, fetchPendingDayMenus]);

  // Auto-Select First Pending Menu when navigating from dashboard or when pending menus exist
  useEffect(() => {
    if (hasAutoSelected || !canReviewApprovals) return;
    if (!pendingMenus || pendingMenus.length === 0) return;

    const isViewPending = searchParams.get("view") === "pending";
    const hasExplicitContext = Boolean(queryCanteen && queryDate && queryService);

    if (isViewPending || !hasExplicitContext) {
      let target = pendingMenus[0];
      if (queryCanteen) {
        const matching = pendingMenus.find((s) => String(s.CANTEENID) === String(queryCanteen));
        if (matching) target = matching;
      }

      if (target) {
        const targetDate = String(target.SERVICEDATE || target.SERVDATE || "").substring(0, 10);
        setSelectedCanteen(String(target.CANTEENID));
        setSelectedDate(targetDate);
        setSelectedService(String(target.SERVICEID));
        setSelectedPendingId(target.DAYSLOTID);
        setHasAutoSelected(true);
      }
    }
  }, [pendingMenus, searchParams, queryCanteen, queryDate, queryService, hasAutoSelected, canReviewApprovals]);

  // Filtered pending list based on canteen selector
  const filteredPendingList = useMemo(() => {
    if (!pendingCanteenFilter) return pendingMenus;
    return (pendingMenus || []).filter(
      (s) => String(s.CANTEENID) === String(pendingCanteenFilter)
    );
  }, [pendingMenus, pendingCanteenFilter]);

  // Try to resolve the DAYSLOTID whenever Canteen, Date, or Service changes
  useEffect(() => {
    async function resolveSlot() {
      if (selectedCanteen && selectedDate && selectedService) {
        setIsResolving(true);
        setError(null);
        try {
          const slots = await getDaySlots({
            CANTEENID: selectedCanteen,
            SERVICEID: selectedService,
            DATEFROM: selectedDate,
            DATETO: selectedDate,
          });
          
          const sObj = services.find((s) => s.SERVICEID === Number(selectedService));
          const defStart = (sObj?.DEFSTART || "08:00").substring(0, 5);
          const defEnd = (sObj?.DEFEND || "10:00").substring(0, 5);

          if (slots && slots.length > 0) {
            const slot = slots[0];
            setResolvedSlot(slot);
            setSlotStartTime(slot.STARTTIME ? slot.STARTTIME.substring(0, 5) : defStart);
            setSlotEndTime(slot.ENDTIME ? slot.ENDTIME.substring(0, 5) : defEnd);
            await fetchDayMenuWorkspace(slot.DAYSLOTID);
          } else {
            // If it's a holiday and manager hasn't enabled holiday override
            if (isCurrentDateHoliday && !holidayOverride) {
              setResolvedSlot(null);
              if (typeof setDayMenus === 'function') setDayMenus([]);
              return;
            }

            // Virtual slot: Auto-creation on save/publish
            const virtualSlot = {
              isNew: true,
              CANTEENID: Number(selectedCanteen),
              SERVICEID: Number(selectedService),
              SERVDATE: selectedDate,
              STARTTIME: defStart,
              ENDTIME: defEnd,
              APPRSTATUSCODE: 'NEW',
            };
            setResolvedSlot(virtualSlot);
            setSlotStartTime(defStart);
            setSlotEndTime(defEnd);
            if (typeof setDayMenus === 'function') setDayMenus([]);
          }
        } catch (error) {
          console.error("Failed to resolve slot", error);
          setResolvedSlot(null);
        } finally {
          setIsResolving(false);
        }
      } else {
        setResolvedSlot(null);
      }
    }
    resolveSlot();
  }, [selectedCanteen, selectedDate, selectedService, isCurrentDateHoliday, holidayOverride, services, fetchDayMenuWorkspace, setError, setDayMenus]);

  // Handle slot timings update for an existing slot
  const handleUpdateTimings = async () => {
    if (!resolvedSlot || resolvedSlot.isNew) return;
    if (isSlotDatePast) {
      setError("Cannot modify slot timings for a past date.");
      return;
    }
    if (!slotStartTime || !slotEndTime || slotEndTime <= slotStartTime) {
      setError("End time must be after start time.");
      return;
    }
    setTimingUpdating(true);
    setError(null);
    setTimingMessage("");
    try {
      await updateDaySlot(resolvedSlot.DAYSLOTID, {
        STARTTIME: slotStartTime,
        ENDTIME: slotEndTime,
        STATUS: resolvedSlot.STATUSCODE || resolvedSlot.STATUS || 'ACT',
        CHGREASON: 'Slot timing updated by manager',
      });
      const updatedSlot = await getDaySlot(resolvedSlot.DAYSLOTID);
      if (updatedSlot) setResolvedSlot(updatedSlot);
      setTimingMessage("Slot timings updated successfully!");
      setTimeout(() => setTimingMessage(""), 3500);
    } catch (err) {
      setError(err.response?.data?.MESSAGE || err.response?.data?.message || err.message || "Failed to update slot timings");
    } finally {
      setTimingUpdating(false);
    }
  };

  const handleSaveSelection = async (itemsToSave) => {
    if (!resolvedSlot) return;
    if (isSlotDatePast) {
      setError("Cannot create or modify day menu for a past date.");
      return;
    }
    const effectiveStart = slotStartTime || resolvedSlot.STARTTIME;
    const effectiveEnd = slotEndTime || resolvedSlot.ENDTIME;
    if (effectiveStart && effectiveEnd && effectiveEnd <= effectiveStart) {
      setError("End time must be after start time.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      let slotId = resolvedSlot.DAYSLOTID;

      // Auto-create Day Slot if missing
      if (resolvedSlot.isNew) {
        const created = await createDaySlot({
          CANTEENID: Number(selectedCanteen),
          SERVICEID: Number(selectedService),
          SERVDATE: selectedDate,
          STARTTIME: slotStartTime || resolvedSlot.STARTTIME,
          ENDTIME: slotEndTime || resolvedSlot.ENDTIME,
        });
        slotId = created.DAYSLOTID;
      }

      const success = await replaceMenuItems(slotId, itemsToSave);
      if (success) {
        await fetchDayMenuWorkspace(slotId);
        const updatedSlot = await getDaySlot(slotId);
        if (updatedSlot) setResolvedSlot(updatedSlot);
        setSuccessMessage("Draft items saved successfully.");
        setTimeout(() => setSuccessMessage(""), 4000);
      }
    } catch (err) {
      setError(err.response?.data?.MESSAGE || err.response?.data?.message || err.message || "Failed to save draft");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAction = async (actionFn, actionName, args = []) => {
    if (!resolvedSlot || resolvedSlot.isNew) return;
    setActionLoading(true);
    const success = await actionFn(resolvedSlot.DAYSLOTID, ...args);
    if (success) {
      await fetchDayMenuWorkspace(resolvedSlot.DAYSLOTID);
      const updatedSlot = await getDaySlot(resolvedSlot.DAYSLOTID);
      if (updatedSlot) setResolvedSlot(updatedSlot);
      if (actionName === 'reject') {
        setShowRejectModal(false);
        setRejectTargetSlot(null);
      }
      setRemarks("");

      // Refresh pending queue
      const remaining = await fetchPendingDayMenus();
      if (setPendingMenusCount) {
        setPendingMenusCount(Array.isArray(remaining) ? remaining.length : 0);
      }
      setSuccessMessage(`✓ Menu ${actionName === 'approve' ? 'approved & published' : actionName === 'reject' ? 'rejected' : 'submitted'} successfully!`);
      setTimeout(() => setSuccessMessage(""), 5000);
    }
    setActionLoading(false);
  };

  // Inspect slot from Pending Approvals Queue
  const handleSelectPendingSlot = (slot) => {
    setSelectedPendingId(slot.DAYSLOTID);
    setSelectedCanteen(String(slot.CANTEENID));
    setSelectedDate(String(slot.SERVICEDATE || slot.SERVDATE).substring(0, 10));
    setSelectedService(String(slot.SERVICEID));
    
    // Auto-override holiday if slot was created on a holiday
    if (holidayMap[String(slot.SERVICEDATE || slot.SERVDATE).substring(0, 10)]) {
      setHolidayOverride(true);
    }

    const el = document.getElementById("slot-context-bar") || document.getElementById("slot-action-bar");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  // Quick Approve directly from Pending Queue Card
  const handleQuickApprovePendingSlot = async (slot) => {
    setActionLoadingSlotId(slot.DAYSLOTID);
    setError(null);
    try {
      const success = await approveMenu(slot.DAYSLOTID, "Quick direct approval by Manager");
      if (success) {
        const slotDate = String(slot.SERVICEDATE || slot.SERVDATE).substring(0, 10);
        setSuccessMessage(`✓ Approved and published menu for ${slot.SERVNAME} on ${slotDate} (${slot.CANTEENNAME})`);
        setTimeout(() => setSuccessMessage(""), 5000);

        const remaining = await fetchPendingDayMenus();
        if (setPendingMenusCount) {
          setPendingMenusCount(Array.isArray(remaining) ? remaining.length : 0);
        }

        // If currently inspected slot was approved, refresh it
        if (resolvedSlot && Number(resolvedSlot.DAYSLOTID) === Number(slot.DAYSLOTID)) {
          await fetchDayMenuWorkspace(slot.DAYSLOTID);
          const updatedSlot = await getDaySlot(slot.DAYSLOTID);
          if (updatedSlot) setResolvedSlot(updatedSlot);
        }
      }
    } catch (err) {
      console.error("Quick approval failed:", err);
    } finally {
      setActionLoadingSlotId(null);
    }
  };

  // Reject slot modal confirm handler
  const handleConfirmReject = async () => {
    const slotId = rejectTargetSlot?.DAYSLOTID || resolvedSlot?.DAYSLOTID;
    if (!slotId) return;
    setActionLoading(true);
    try {
      const success = await rejectMenu(slotId, remarks);
      if (success) {
        setSuccessMessage("Menu rejected and returned to assistant for revision.");
        setTimeout(() => setSuccessMessage(""), 5000);
        setShowRejectModal(false);
        setRemarks("");
        setRejectTargetSlot(null);

        const remaining = await fetchPendingDayMenus();
        if (setPendingMenusCount) {
          setPendingMenusCount(Array.isArray(remaining) ? remaining.length : 0);
        }

        if (resolvedSlot && Number(resolvedSlot.DAYSLOTID) === Number(slotId)) {
          await fetchDayMenuWorkspace(slotId);
          const updatedSlot = await getDaySlot(slotId);
          if (updatedSlot) setResolvedSlot(updatedSlot);
        }
      }
    } catch (err) {
      console.error("Rejection failed:", err);
    } finally {
      setActionLoading(false);
    }
  };

  // Use status from slot (APPRSTATUSCODE from CMSLISTSLOT / CMSGETSLOT)
  const slotStatus = resolvedSlot?.APPRSTATUSCODE || resolvedSlot?.APPRSTATUS || resolvedSlot?.MENUAPPRSTATUS || (resolvedSlot?.isNew ? 'NEW' : 'DRF');
  const isDraftOrRejected = slotStatus === 'DRF' || slotStatus === 'REJ';
  const isPending = slotStatus === 'PEN';
  const isApproved = slotStatus === 'APR' || slotStatus === 'APP';

  const handleQuickPublish = async () => {
    if (!resolvedSlot || resolvedSlot.isNew) return;
    setActionLoading(true);
    try {
      // Step 1: Submit to PEN
      const submitSuccess = await submitMenu(resolvedSlot.DAYSLOTID);
      if (submitSuccess) {
        // Step 2: Immediately Approve/Publish
        const approveSuccess = await approveMenu(resolvedSlot.DAYSLOTID, remarks || "Direct approval by Manager");
        if (approveSuccess) {
          await fetchDayMenuWorkspace(resolvedSlot.DAYSLOTID);
          const updatedSlot = await getDaySlot(resolvedSlot.DAYSLOTID);
          if (updatedSlot) setResolvedSlot(updatedSlot);
          
          const remaining = await fetchPendingDayMenus();
          if (setPendingMenusCount) {
            setPendingMenusCount(Array.isArray(remaining) ? remaining.length : 0);
          }
          setSuccessMessage("✓ Menu approved and published successfully!");
          setTimeout(() => setSuccessMessage(""), 5000);
        }
      }
    } catch (err) {
      console.error("Quick publish failed", err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveAndPublish = async (itemsToSave) => {
    if (!resolvedSlot) return;
    if (isSlotDatePast) {
      setError("Cannot publish menu for a past date.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      let slotId = resolvedSlot.DAYSLOTID;
      const isBrandNew = Boolean(resolvedSlot.isNew);

      // Step 1: Auto-create slot if brand new
      if (isBrandNew) {
        const created = await createDaySlot({
          CANTEENID: Number(selectedCanteen),
          SERVICEID: Number(selectedService),
          SERVDATE: selectedDate,
          STARTTIME: slotStartTime || resolvedSlot.STARTTIME,
          ENDTIME: slotEndTime || resolvedSlot.ENDTIME,
        });
        slotId = created.DAYSLOTID;
      }

      // Step 2: Save menu items
      const saveSuccess = await replaceMenuItems(slotId, itemsToSave);
      if (saveSuccess) {
        // Submit + approve for brand new/draft/rejected slots, or approve directly if pending ('PEN')
        if (isBrandNew || slotStatus === 'DRF' || slotStatus === 'REJ') {
          const submitSuccess = await submitMenu(slotId);
          if (submitSuccess) {
            await approveMenu(slotId, "Direct approval on save and publish");
          }
        } else if (slotStatus === 'PEN') {
          await approveMenu(slotId, "Approved and published by Manager");
        }
        await fetchDayMenuWorkspace(slotId);
        const updatedSlot = await getDaySlot(slotId);
        if (updatedSlot) setResolvedSlot(updatedSlot);

        const remaining = await fetchPendingDayMenus();
        if (setPendingMenusCount) {
          setPendingMenusCount(Array.isArray(remaining) ? remaining.length : 0);
        }
        setSuccessMessage("✓ Menu saved and published successfully!");
        setTimeout(() => setSuccessMessage(""), 5000);
      }
    } catch (err) {
      setError(err.response?.data?.MESSAGE || err.response?.data?.message || err.message || "Failed to publish menu");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header aligned with ISRO Space Blue / Saffron design */}
      <PageHeader pageKey="daymenu" />

      {/* Success Notification Banner */}
      {successMessage && (
        <div className="p-4 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircleIcon className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage("")}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="p-4 bg-rose-50/80 text-rose-700 border border-rose-200 rounded-xl flex items-start gap-3">
          <svg className="mt-0.5 shrink-0 text-rose-500 w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {/* ── Pending Approvals Review Queue (for Managers/Admins) ── */}
      {canReviewApprovals && (
        <PendingApprovalsQueue
          pendingList={filteredPendingList}
          selectedSlotId={selectedPendingId || (isPending ? resolvedSlot?.DAYSLOTID : null)}
          onSelectSlot={handleSelectPendingSlot}
          onApproveSlot={handleQuickApprovePendingSlot}
          onRejectSlot={(slot) => {
            setRejectTargetSlot(slot);
            setShowRejectModal(true);
          }}
          loading={pendingLoading}
          actionLoadingSlotId={actionLoadingSlotId}
          canteens={canteens}
          selectedCanteenFilter={pendingCanteenFilter}
          onCanteenFilterChange={setPendingCanteenFilter}
          onRefresh={fetchPendingDayMenus}
        />
      )}

      {/* Step 1: Select Day Slot (Full Width Context Bar) */}
      <div id="slot-context-bar" className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 bg-slate-50 border-b border-slate-100">
          {/* Holiday Alert Banner with granular override */}
          {isCurrentDateHoliday && (
            <div className="mb-5 p-4 rounded-xl border border-orange-200 bg-orange-50/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-300">
              <div className="flex items-center gap-3">
                <span className="text-2xl">🏖️</span>
                <div>
                  <p className="text-sm font-bold text-orange-950">
                    {selectedDate} is a Public Holiday: <span className="text-orange-700 underline">{holidayMap[selectedDate]}</span>
                  </p>
                  <p className="text-xs text-orange-800/80 mt-0.5">
                    Canteen is closed by default. Toggle below to open catering services and configure menu for this day.
                  </p>
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-2 rounded-lg border border-orange-300 shadow-sm hover:border-orange-500 transition-all select-none shrink-0">
                <input
                  type="checkbox"
                  checked={holidayOverride}
                  onChange={(e) => setHolidayOverride(e.target.checked)}
                  className="w-4 h-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500"
                />
                <span className="text-xs font-bold text-orange-900">
                  {holidayOverride ? "✓ Open Canteen on Holiday" : "Enable Canteen on Holiday"}
                </span>
              </label>
            </div>
          )}

          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-slate-800">Step 1: Select Day Slot Context</h2>
            {/* Status Indicator */}
            <div>
              {isResolving ? (
                <span className="px-3 py-1.5 bg-slate-100 text-slate-600 rounded-full text-sm font-medium flex items-center gap-2">
                  <span className="animate-spin h-3.5 w-3.5 border-2 border-slate-400 border-t-transparent rounded-full"></span>
                  Resolving...
                </span>
              ) : isSlotDatePast ? (
                <span className="px-3 py-1.5 bg-slate-200 text-slate-700 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-sm">
                  🔒 Past Date (Read-Only)
                </span>
              ) : resolvedSlot?.isNew ? (
                <span className="px-3 py-1.5 bg-blue-100 text-blue-800 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                  Auto-Create Slot Mode
                </span>
              ) : resolvedSlot ? (
                <span className="px-3 py-1.5 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-sm">
                  <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                  Existing Slot #{resolvedSlot.DAYSLOTID}
                </span>
              ) : selectedCanteen && selectedDate && selectedService && isCurrentDateHoliday && !holidayOverride ? (
                <span className="px-3 py-1.5 bg-rose-100 text-rose-700 rounded-full text-xs font-bold">
                  Holiday (Closed)
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Canteen</label>
              <select
                value={selectedCanteen}
                onChange={(e) => {
                  setSelectedCanteen(e.target.value);
                  setSelectedPendingId(null);
                }}
                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">Select Canteen</option>
                {canteens.map((c) => (
                  <option key={c.CANTEENID} value={c.CANTEENID}>{c.CANTEENNAME}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Date</label>
              <DateInput
                value={selectedDate}
                min={todayStr}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSelectedPendingId(null);
                }}
                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Service</label>
              <select
                value={selectedService}
                onChange={(e) => {
                  setSelectedService(e.target.value);
                  setSelectedPendingId(null);
                }}
                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">Select Service</option>
                {services.map((s) => (
                  <option key={s.SERVICEID} value={s.SERVICEID}>{s.SERVNAME}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Inline Slot Timings Configuration */}
          {resolvedSlot && (
            <div className="mt-5 pt-5 border-t border-slate-200/80 grid grid-cols-1 md:grid-cols-3 gap-6 items-end animate-in fade-in duration-300">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Slot Start Time
                </label>
                <input
                  type="time"
                  value={slotStartTime}
                  onChange={(e) => setSlotStartTime(e.target.value)}
                  className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  Slot End Time
                </label>
                <input
                  type="time"
                  value={slotEndTime}
                  onChange={(e) => setSlotEndTime(e.target.value)}
                  className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono text-sm"
                />
              </div>
              <div>
                {resolvedSlot.isNew ? (
                  <div className="text-xs text-blue-800 bg-blue-50/80 p-2.5 rounded-lg border border-blue-200">
                    ✨ <strong>Auto-Slot:</strong> Slot will be created with these serving hours on save.
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleUpdateTimings}
                      disabled={timingUpdating || !slotStartTime || !slotEndTime}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg transition-colors shadow-sm disabled:opacity-50 flex items-center gap-1.5 shrink-0"
                    >
                      {timingUpdating ? "Updating..." : "Update Timings"}
                    </button>
                    {timingMessage && (
                      <span className="text-xs text-emerald-600 font-bold animate-in fade-in">
                        {timingMessage}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Bar for the Slot */}
      {resolvedSlot && (
        <div id="slot-action-bar" className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Slot Status & Actions</span>
            <div className="flex items-center gap-2 mt-1">
              {resolvedSlot.isNew && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700 border border-blue-200">NEW SLOT (UNSAVED)</span>}
              {!resolvedSlot.isNew && slotStatus === 'DRF' && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">DRAFT</span>}
              {!resolvedSlot.isNew && slotStatus === 'REJ' && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">REJECTED</span>}
              {!resolvedSlot.isNew && slotStatus === 'PEN' && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200 animate-pulse">PENDING APPROVAL</span>}
              {!resolvedSlot.isNew && isApproved && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">✓ APPROVED & PUBLISHED</span>}
              
              <span className="text-slate-600 text-sm font-medium">
                {resolvedSlot.isNew && "Select items from catalog below, then click Save Draft or Save & Publish."}
                {!resolvedSlot.isNew && slotStatus === 'DRF' && "Menu is in draft state. Save items, then submit or publish."}
                {!resolvedSlot.isNew && slotStatus === 'REJ' && "Menu was rejected. Make corrections and resubmit."}
                {!resolvedSlot.isNew && slotStatus === 'PEN' && "Waiting for Canteen Manager review and approval."}
                {!resolvedSlot.isNew && isApproved && "Menu is live! You can add/modify items below and update immediately."}
              </span>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-2.5">
            {/* Draft / Unsaved Actions */}
            {!resolvedSlot.isNew && isDraftOrRejected && (
              <>
                <button
                  onClick={() => handleAction(submitMenu, 'submit')}
                  disabled={actionLoading || isSubmitting || dayMenus.length === 0}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-lg transition-colors shadow-sm disabled:opacity-50"
                >
                  {actionLoading ? 'Submitting...' : 'Submit for Approval'}
                </button>
                {isManager && (
                  <button
                    onClick={handleQuickPublish}
                    disabled={actionLoading || isSubmitting || dayMenus.length === 0}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-lg transition-colors shadow-sm shadow-emerald-500/20 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {actionLoading ? 'Publishing...' : '✓ Approve & Publish Menu'}
                  </button>
                )}
              </>
            )}
            
            {/* Pending Approval Actions for Manager */}
            {!resolvedSlot.isNew && isPending && isManager && (
              <>
                <button
                  onClick={() => {
                    setRejectTargetSlot(resolvedSlot);
                    setShowRejectModal(true);
                  }}
                  disabled={actionLoading}
                  className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium text-sm rounded-lg border border-rose-200 transition-colors disabled:opacity-50"
                >
                  Reject Menu
                </button>
                <button
                  onClick={() => handleAction(approveMenu, 'approve', [remarks || 'Approved by Manager'])}
                  disabled={actionLoading}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-lg transition-colors shadow-md shadow-emerald-500/20 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {actionLoading ? 'Approving...' : '✓ Approve & Publish Menu'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* 50/50 Split Layout for Builder and Table */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        
        {/* Left Side: Single-Column Menu Catalog Builder */}
        <div className="flex flex-col h-[700px]">
          <SingleDayBuilder 
            resolvedSlot={resolvedSlot}
            initialWorkspaceItems={dayMenus}
            onSaveSelection={handleSaveSelection}
            onSaveAndPublish={handleSaveAndPublish}
            isManager={isManager}
            isSubmitting={isSubmitting}
          />
        </div>

        {/* Right Side: Current Table */}
        <div className="flex flex-col h-[700px]">
          {resolvedSlot ? (
            loading && dayMenus.length === 0 ? (
              <div className="p-12 flex justify-center items-center bg-white rounded-xl shadow-sm border border-slate-200 h-full">
                <div className="w-8 h-8 rounded-full border-4 border-slate-200 border-t-blue-600 animate-spin"></div>
              </div>
            ) : (
              <DayMenuTable dayMenus={dayMenus} />
            )
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-500 bg-slate-50/50 rounded-xl border border-dashed border-slate-300">
              <svg className="h-16 w-16 text-slate-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <h3 className="text-lg font-medium text-slate-700 mb-1">No Slot Selected</h3>
              <p className="max-w-xs text-sm">
                Select a pending slot from the queue above or resolve a day slot to view its current menu and items.
              </p>
            </div>
          )}
        </div>

      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-800">Reject Menu</h3>
                {rejectTargetSlot && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {rejectTargetSlot.SERVNAME || ""} · {rejectTargetSlot.CANTEENNAME || ""} ({String(rejectTargetSlot.SERVICEDATE || rejectTargetSlot.SERVDATE || "").substring(0, 10)})
                  </p>
                )}
              </div>
            </div>
            <div className="p-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">Rejection Remarks (Required)</label>
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows={3}
                maxLength={255}
                required
                className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 text-sm"
                placeholder="Explain what needs to be changed by the assistant..."
              />
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectTargetSlot(null);
                }}
                className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-lg transition-colors text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReject}
                disabled={actionLoading || !remarks.trim()}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 text-sm"
              >
                {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
