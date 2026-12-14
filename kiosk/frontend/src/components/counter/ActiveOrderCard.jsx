import React, { useEffect } from "react";

export default function ActiveOrderCard({
  orderData,
  onServe,
  serveLoading,
  onCancelClick,
  onClear,
}) {
  const header = orderData?.HEADER;
  const items = orderData?.ITEMS || [];

  const isServed = header?.STATUSCODE === "SRV";
  const isCancelled = header?.STATUSCODE === "CAN";
  const isReady = header?.STATUSCODE === "CRT" || (!isServed && !isCancelled);

  // Keyboard shortcuts: Press Enter to serve order, Escape to clear
  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (activeTag === "input" || activeTag === "textarea") return;

      if (e.key === "Enter" && isReady && !serveLoading) {
        e.preventDefault();
        onServe();
      } else if (e.key === "Escape") {
        onClear();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isReady, serveLoading, onServe, onClear]);

  const customerBadge =
    header?.CTYPECODE === "PRM"
      ? { label: "Staff", bg: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" }
      : header?.CTYPECODE === "CNT"
      ? { label: "Contractor", bg: "bg-amber-500/20 text-amber-300 border-amber-500/40" }
      : { label: "Visitor", bg: "bg-purple-500/20 text-purple-300 border-purple-500/40" };

  const firstLetter = (header?.CUSTOMERNAME || "E")[0].toUpperCase();

  return (
    <div className="h-full w-full flex gap-2.5 sm:gap-3 select-none overflow-hidden text-white font-sans">
      {/* ========================================================= */}
      {/* LEFT COLUMN: Customer Profile & Dispense Controls (~38%)   */}
      {/* ========================================================= */}
      <div className="w-[38%] bg-[#0d1838] border-2 border-blue-600/40 rounded-2xl p-3 flex flex-col justify-between shadow-2xl relative">
        <div>
          {/* Customer Identity Block */}
          <div className="flex items-center gap-2.5 pb-2.5 mb-2.5 border-b border-blue-900/50">
            <div className="w-10 h-10 rounded-full bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-cyan-300 font-black text-lg shadow-sm shrink-0">
              {firstLetter}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className={`px-2 py-0.2 rounded-full text-[9px] font-bold uppercase tracking-wider border ${customerBadge.bg}`}>
                  {customerBadge.label}
                </span>
                <span className="text-[10px] font-mono text-slate-400 truncate">
                  ID: {header?.LOGINID || header?.CUSTOMERID}
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-black text-white font-grotesk tracking-tight leading-tight truncate">
                {header?.CUSTOMERNAME || "Customer Name"}
              </h2>
            </div>
          </div>

          {/* Token & Slot Box */}
          <div className="p-2.5 rounded-xl bg-[#091126] border border-blue-900/50 mb-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">Token Number:</span>
              <span className="text-base font-black text-cyan-400">
                #{header?.BOOKNO}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mt-1">
              <span>Service Slot:</span>
              <span className="text-white font-bold">{header?.SERVNAME || "Meal Slot"}</span>
            </div>
          </div>

          {/* Status Indicator Banner */}
          <div className="mb-2">
            {isReady && (
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                <span>Ready to Dispense</span>
              </div>
            )}
            {isServed && (
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                ⚠️ Already Served {header?.SERVEDON ? `(${String(header.SERVEDON).slice(11, 16)})` : ""}
              </div>
            )}
            {isCancelled && (
              <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold">
                ✕ Booking Cancelled
              </div>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div className="space-y-2 pt-2 border-t border-blue-900/50">
          {isReady && (
            <button
              type="button"
              onClick={onServe}
              disabled={serveLoading}
              className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 active:scale-[0.98] text-slate-950 font-black text-sm sm:text-base rounded-xl transition-all shadow-[0_0_15px_rgba(16,185,129,0.35)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {serveLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Serving Order...</span>
                </>
              ) : (
                <>
                  <span>SERVE ORDER ✓</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/15 font-mono font-bold text-slate-950">
                    [Enter]
                  </span>
                </>
              )}
            </button>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClear}
              className="flex-1 py-1.5 bg-[#101e42] hover:bg-[#182c61] border border-blue-900/60 rounded-xl text-xs font-bold text-slate-300 transition-all cursor-pointer active:scale-95 text-center"
            >
              Clear [Esc]
            </button>
            {isReady && (
              <button
                type="button"
                onClick={onCancelClick}
                className="py-1.5 px-3 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/60 rounded-xl text-xs font-bold text-rose-300 transition-all cursor-pointer active:scale-95 text-center"
              >
                Cancel Order
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* RIGHT COLUMN: Food Portion Tray / Checklist (~62%)         */}
      {/* ========================================================= */}
      <div className="w-[62%] bg-[#0d1838] border-2 border-blue-600/40 rounded-2xl p-2.5 flex flex-col min-h-0 shadow-2xl">
        <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-blue-900/40 px-1">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono">
            Dishes to Dispense ({items.length} items)
          </span>
          <span className="text-[10px] font-mono text-cyan-300/80">
            Standard Serving Portions
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {items.map((item, idx) => (
            <div
              key={item.BOOKITEMID || idx}
              className="flex items-center justify-between p-3 rounded-xl bg-[#091126] border border-blue-900/60 text-white shadow-sm"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#132247] border border-blue-800/60 flex items-center justify-center text-base shrink-0">
                  🍲
                </div>
                <div className="truncate">
                  <div className="text-xs sm:text-sm font-bold text-white truncate font-sans">
                    {item.ITEMNAME || "Dish Item"}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    Meal Portion
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 px-2 py-1 rounded-lg bg-[#070e24] border border-blue-900/60">
                <span className="text-base sm:text-lg font-black text-cyan-400 font-mono">
                  ×{item.QTY || 1}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
