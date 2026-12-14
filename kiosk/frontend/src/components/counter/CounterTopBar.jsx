import React, { useState, useEffect } from "react";
import { kioskApi } from "../../api/kioskApi";
import { KIOSK_CONTENT } from "../../config/kioskContent";

export default function CounterTopBar({
  staffSession,
  selectedCanteen,
  activeSlot,
  todaySlots = [],
  onSelectSlot,
  onOpenOnSpot,
  onSwitchCanteen,
  onLogout,
}) {
  const staffName = staffSession?.user?.fullName || KIOSK_CONTENT.counter.defaultStaffName;
  const staffRole = staffSession?.user?.canteenRoles?.[0]?.roleName || KIOSK_CONTENT.counter.defaultRoleName;

  const [healthStatus, setHealthStatus] = useState({ online: true, pendingOutbox: 0 });

  useEffect(() => {
    let mounted = true;
    const checkStatus = () => {
      kioskApi
        .getHealth()
        .then((res) => {
          if (!mounted) return;
          const data = res.data?.DATA || res.data || {};
          setHealthStatus({
            online: true,
            pendingOutbox: data.outbox?.pendingBookings || 0,
          });
        })
        .catch(() => {
          if (!mounted) return;
          setHealthStatus((prev) => ({ ...prev, online: false }));
        });
    };
    checkStatus();
    const interval = setInterval(checkStatus, 10000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <header className="kiosk-topbar">
      <div className="flex items-center justify-between gap-2 w-full">
        {/* Left: Terminal Scope, Canteen & Slot */}
        <div className="flex items-center gap-2 min-w-0">
          {/* Serving Counter Status Badge */}
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-kiosk-pill border border-blue-800/60 shadow-sm shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[11px] font-bold text-slate-300 font-mono tracking-wider">
              {KIOSK_CONTENT.counter.badge}
            </span>
          </div>

          {/* Sync Status Badge */}
          {healthStatus.pendingOutbox > 0 ? (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              {KIOSK_CONTENT.counter.offlinePrefix} ({healthStatus.pendingOutbox})
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {healthStatus.online ? KIOSK_CONTENT.counter.onlineLabel : KIOSK_CONTENT.counter.localLabel}
            </span>
          )}

          {/* Canteen Facility Pill */}
          <button
            type="button"
            onClick={onSwitchCanteen}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#101e42] hover:bg-[#1a336b] border border-blue-900/60 text-xs font-bold text-cyan-300 transition-all cursor-pointer active:scale-95 shadow-sm shrink-0 truncate max-w-[150px]"
            title="Click to switch operating canteen"
          >
            <span>📍</span>
            <span className="truncate">{selectedCanteen?.canteenName || "Canteen"}</span>
            <span className="text-[10px] text-slate-400">⇄</span>
          </button>

          {/* Meal Slot Badge */}
          {activeSlot ? (
            <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold shrink-0 truncate max-w-[170px]">
              <span>🍲</span>
              <span className="truncate">{activeSlot.SERVNAME || "Meal Slot"}</span>
              <span className="text-[10px] text-emerald-300/80 font-mono">
                ({activeSlot.STARTTIME ? String(activeSlot.STARTTIME).slice(0, 5) : ""}-{activeSlot.ENDTIME ? String(activeSlot.ENDTIME).slice(0, 5) : ""})
              </span>
            </div>
          ) : (
            <div className="text-[10px] text-slate-500 italic font-mono shrink-0">{KIOSK_CONTENT.counter.noSlotLabel}</div>
          )}
        </div>

        {/* Right: Actions & Staff Profile */}
        <div className="flex items-center gap-2 shrink-0">
          {/* On-Spot Surplus Food Button */}
          <button
            type="button"
            onClick={onOpenOnSpot}
            className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 active:scale-95 border border-amber-500/40 text-amber-300 font-bold text-xs rounded-lg transition-all flex items-center gap-1 shadow-sm cursor-pointer shrink-0"
          >
            <span>➕</span>
            <span>On-Spot Food</span>
          </button>

          {/* Staff Identity Pill */}
          <div className="px-2 py-0.5 rounded-lg bg-[#0d1a38] border border-blue-900/60 text-right shrink-0">
            <span className="text-[11px] font-bold text-slate-200 block leading-tight">{staffName}</span>
          </div>

          {/* End Shift / Logout Button */}
          <button
            type="button"
            onClick={onLogout}
            className="px-2.5 py-1 bg-[#101e42] hover:bg-rose-950 hover:text-rose-300 hover:border-rose-700/60 border border-blue-900/60 text-slate-300 text-xs font-bold rounded-lg transition-all cursor-pointer active:scale-95 shadow-sm shrink-0"
          >
            End Shift ✕
          </button>
        </div>
      </div>
    </header>
  );
}
