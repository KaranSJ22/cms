import React from "react";
import { formatINR } from "../utils/formatters";

export default function NextDayExpressTab({
  targetDate,
  availableServices = [],
  servicesLoading,
  selectedService,
  serviceMenu,
  menuLoading,
  handleSelectService,
  handleBackToServices,
  selectedItems,
  handleQuantityChange,
  handleConfirmBooking,
  bookingLoading,
  isServiceBooked,
}) {
  // ────────────────────────────────────────────────────────────
  // STEP 2: 2-Column Split Dish Selection & Live Cart
  // ────────────────────────────────────────────────────────────
  if (selectedService) {
    const items = serviceMenu?.items || [];
    const selectedList = items.filter((i) => (selectedItems[i.dayMenuId] || 0) > 0);
    const totalQty = selectedList.reduce((sum, i) => sum + (selectedItems[i.dayMenuId] || 0), 0);
    const totalAmt = selectedList.reduce(
      (sum, i) => sum + i.rate * (selectedItems[i.dayMenuId] || 0),
      0
    );

    return (
      <div className="h-full flex gap-2.5 sm:gap-3 select-none overflow-hidden text-white font-sans">
        {/* ========================================================= */}
        {/* LEFT COLUMN: Order Summary & Checkout Card (~38% Width)   */}
        {/* ========================================================= */}
        <div className="w-[38%] bg-[#0d1838] border-2 border-blue-600/40 rounded-2xl p-3 flex flex-col justify-between shadow-2xl relative">
          <div>
            {/* Top Navigation & Service Details */}
            <div className="flex items-center justify-between mb-2 pb-2 border-b border-blue-900/50">
              <button
                type="button"
                onClick={handleBackToServices}
                className="px-2 py-1 rounded-xl bg-[#101e42] hover:bg-[#192f66] text-cyan-300 text-xs font-bold transition-all cursor-pointer active:scale-95 border border-blue-900/60 flex items-center gap-1 shadow-sm"
              >
                ← Services
              </button>
              <div className="text-right leading-tight">
                <span className="text-xs font-black text-white font-grotesk block">{selectedService.serviceName}</span>
                <span className="text-[10px] text-cyan-300/80 font-mono">
                  {selectedService.startTime} - {selectedService.endTime}
                </span>
              </div>
            </div>

            {/* Cart Header */}
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono">
                Order Summary
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-400/40 text-cyan-300">
                {totalQty} {totalQty === 1 ? "item" : "items"}
              </span>
            </div>

            {/* Itemized Cart List */}
            {selectedList.length === 0 ? (
              <div className="my-3 p-3 rounded-xl bg-[#091126] border border-blue-900/40 text-center">
                <span className="text-lg mb-1 block">🍽️</span>
                <p className="text-[11px] text-slate-400 leading-relaxed font-mono">
                  Your tray is empty.<br />Tap <span className="text-cyan-400 font-bold">[ + ]</span> on dishes to add them.
                </p>
              </div>
            ) : (
              <div className="max-h-[140px] overflow-y-auto space-y-1.5 pr-1 my-1">
                {selectedList.map((item) => {
                  const qty = selectedItems[item.dayMenuId];
                  return (
                    <div
                      key={item.dayMenuId}
                      className="flex items-center justify-between p-2 rounded-xl bg-[#091126] border border-blue-900/50 text-xs"
                    >
                      <div className="truncate mr-2">
                        <span className="font-bold text-white block truncate">{item.itemName}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{formatINR(item.rate)} each</span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs font-mono font-bold text-cyan-300">
                          {formatINR(item.rate * qty)}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono block">×{qty}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Checkout Actions */}
          <div className="pt-2 border-t border-blue-900/50 space-y-2">
            <div className="flex items-baseline justify-between px-1">
              <span className="text-[11px] text-slate-400 font-mono uppercase">Total Bill:</span>
              <span className="text-xl font-black font-mono text-cyan-400 tracking-tight">
                {formatINR(totalAmt)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleConfirmBooking}
              disabled={totalQty === 0 || bookingLoading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 active:scale-[0.98] text-white text-xs sm:text-sm font-black tracking-wide font-grotesk shadow-[0_0_15px_rgba(6,182,212,0.35)] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
            >
              {bookingLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Placing Pre-Booking...</span>
                </>
              ) : (
                <span>Confirm & Pre-Book ➔</span>
              )}
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT COLUMN: Available Dishes List (~62% Width)          */}
        {/* ========================================================= */}
        <div className="w-[62%] bg-[#0d1838] border-2 border-blue-600/40 rounded-2xl p-2.5 flex flex-col min-h-0 shadow-2xl">
          <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-blue-900/40 px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono">
              Available Dishes ({items.length})
            </span>
            <span className="text-[10px] font-mono text-cyan-300/80">
              Max portions applied
            </span>
          </div>

          {menuLoading ? (
            <div className="flex-1 flex items-center justify-center text-slate-400 text-xs font-mono">
              <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mr-2" />
              Loading published dishes...
            </div>
          ) : items.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-slate-400 bg-[#091126] rounded-xl border border-blue-900/40 m-1">
              <span className="text-2xl mb-1">🍲</span>
              <p className="text-xs font-bold text-white">No Dishes Published</p>
              <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                The canteen manager has not published the menu for this slot yet.
              </p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {items.map((item) => {
                const qty = selectedItems[item.dayMenuId] || 0;
                return (
                  <div
                    key={item.dayMenuId}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                      qty > 0
                        ? "bg-[#091126] border-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.2)]"
                        : "bg-[#101e42]/60 border-blue-900/60 hover:border-blue-700/60"
                    }`}
                  >
                    {/* Dish Info */}
                    <div className="flex-1 mr-2 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate block font-sans">
                          {item.itemName}
                        </span>
                        {item.isSpecial ? (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Special
                          </span>
                        ) : null}
                      </div>
                      <span className="text-xs font-mono font-bold text-cyan-400 mt-0.5 block">
                        {formatINR(item.rate)}
                      </span>
                    </div>

                    {/* Touch Stepper Controls */}
                    <div className="flex items-center gap-1.5 bg-[#070e24] p-1 rounded-xl border border-blue-900/60 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleQuantityChange(item.dayMenuId, -1)}
                        disabled={qty === 0}
                        className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#132247] hover:bg-[#1c336b] active:scale-90 text-white font-black text-sm disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all border border-blue-900/40"
                      >
                        -
                      </button>
                      <span className={`w-6 text-center font-mono font-black text-xs ${qty > 0 ? "text-cyan-300" : "text-slate-500"}`}>
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuantityChange(item.dayMenuId, 1)}
                        disabled={qty >= (item.maxQty || 2)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 active:scale-90 text-white font-black text-sm disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all shadow-sm"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ────────────────────────────────────────────────────────────
  // STEP 1: Service Selection (Breakfast / Lunch / Dinner)
  // ────────────────────────────────────────────────────────────
  return (
    <div className="h-full flex flex-col justify-between select-none text-white font-sans max-w-2xl mx-auto w-full">
      <div className="text-center pb-2">
        <h3 className="text-sm font-black text-white font-grotesk tracking-tight">
          Select Meal Service for Tomorrow
        </h3>
        <p className="text-[11px] text-slate-400 font-mono">
          Target Date: <span className="font-bold text-cyan-400">{targetDate}</span>
        </p>
      </div>

      {servicesLoading ? (
        <div className="flex-1 flex items-center justify-center text-slate-400 text-xs font-mono">
          <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mr-2" />
          Loading published services...
        </div>
      ) : availableServices.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-400 bg-[#0d1838] rounded-2xl border border-blue-900/60 shadow-xl m-2">
          <span className="text-3xl mb-2">🍽️</span>
          <h4 className="text-sm font-bold text-white">No Services Published</h4>
          <p className="text-xs text-slate-400 font-mono mt-1 max-w-sm">
            There are no meal services scheduled for advance pre-booking tomorrow.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 flex-1 items-center max-h-[300px]">
          {availableServices.map((svc) => {
            const alreadyBooked = isServiceBooked(svc.serviceId);
            return (
              <button
                key={svc.serviceId}
                type="button"
                onClick={() => !alreadyBooked && handleSelectService(svc)}
                disabled={alreadyBooked}
                className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer h-[120px] shadow-lg ${
                  alreadyBooked
                    ? "bg-[#091126]/60 border-blue-950 opacity-60 cursor-not-allowed"
                    : "bg-[#0d1838] hover:bg-[#132247] border-blue-800/60 hover:border-cyan-400 active:scale-[0.98]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-black text-white font-grotesk">{svc.serviceName}</span>
                    {alreadyBooked && (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        Booked
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono">
                    ⏰ {svc.startTime} - {svc.endTime}
                  </p>
                </div>

                <div className="text-xs font-bold text-cyan-400 flex items-center justify-between pt-1 border-t border-blue-900/40">
                  <span>{svc.totalItems || 0} Dishes</span>
                  <span>Select ➔</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
