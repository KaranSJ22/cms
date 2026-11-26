import React, { useEffect, useState } from "react";
import { formatINR } from "../utils/formatters";

export default function ConfirmationModal({ confirmation, onClose, onBookMore }) {
  const [countdown, setCountdown] = useState(6);

  useEffect(() => {
    if (countdown <= 0) {
      onClose();
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, onClose]);

  if (!confirmation) return null;

  const {
    serviceName,
    serviceDate,
    customerName,
    loginId,
    itemsSummary = [],
    totalAmount,
    offlineUuid,
    bookNo,
    isOfflineRecord,
    disclaimer,
  } = confirmation;

  const isOnline = !isOfflineRecord;
  const displayRef = isOnline
    ? bookNo || "CONFIRMED"
    : String(offlineUuid || confirmation.bookingId || "PENDING").slice(0, 8).toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/85 backdrop-blur-md select-none text-white font-sans">
      <div
        className={`w-full max-w-2xl bg-[#070e24] border-2 ${
          isOnline ? "border-cyan-500/80 shadow-[0_0_25px_rgba(6,182,212,0.3)]" : "border-amber-500/80 shadow-[0_0_25px_rgba(245,158,11,0.3)]"
        } rounded-2xl p-3 flex gap-3 shadow-2xl max-h-[380px] overflow-hidden`}
      >
        {/* ========================================================= */}
        {/* LEFT COLUMN: Digital Token Badge & Controls (~42% Width)  */}
        {/* ========================================================= */}
        <div className="w-[42%] bg-[#0d1838] border border-blue-900/60 rounded-xl p-3 flex flex-col justify-between text-center relative">
          <div>
            {/* Status Icon */}
            <div
              className={`w-10 h-10 rounded-full ${
                isOnline
                  ? "bg-emerald-500/20 border-2 border-emerald-400 text-emerald-300 shadow-emerald-500/20"
                  : "bg-amber-500/20 border-2 border-amber-400 text-amber-300 shadow-amber-500/20"
              } flex items-center justify-center mx-auto mb-2 text-xl shadow-lg`}
            >
              {isOnline ? "✓" : "⏳"}
            </div>

            <h2 className="text-base font-black text-white font-grotesk tracking-tight leading-tight">
              {isOnline ? "Booking Confirmed!" : "Saved (Offline)"}
            </h2>
            <p className="text-[10px] text-cyan-300/80 font-mono mt-0.5">
              {isOnline ? "Verified Centrally" : "Will sync on reconnect"}
            </p>

            {/* Token Badge */}
            <div className="my-2.5 p-2 rounded-xl bg-[#091126] border border-cyan-500/40 shadow-inner">
              <span className="text-[9px] font-mono uppercase text-slate-400 block tracking-wider">
                Digital Token No.
              </span>
              <span className="text-2xl font-black font-mono text-cyan-400 tracking-wider">
                #{displayRef}
              </span>
            </div>
          </div>

          {/* Action Buttons & Countdown */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[10px] font-mono text-slate-400 block">
              Auto-exit in <strong className="text-cyan-300">{countdown}s</strong>
            </span>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 active:scale-95 text-white font-black text-xs rounded-xl transition-all cursor-pointer shadow-md"
            >
              Finish Session
            </button>

            {onBookMore && (
              <button
                type="button"
                onClick={onBookMore}
                className="w-full py-1.5 bg-[#101e42] hover:bg-[#182c61] text-cyan-300 text-[11px] font-bold rounded-xl border border-blue-900/60 transition-all cursor-pointer active:scale-95"
              >
                + Book Another Meal
              </button>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT COLUMN: Order Breakdown & Instructions (~58% Width)  */}
        {/* ========================================================= */}
        <div className="w-[58%] bg-[#0d1838] border border-blue-900/60 rounded-xl p-3 flex flex-col justify-between text-left">
          <div>
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-blue-900/50">
              <div>
                <span className="text-xs font-black text-white font-grotesk block">{serviceName || "Meal Service"}</span>
                <span className="text-[10px] text-cyan-300/80 font-mono">Date: {serviceDate}</span>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-300 block">{customerName}</span>
                <span className="text-[10px] text-slate-400 font-mono">ID: {loginId}</span>
              </div>
            </div>

            {/* Dishes Summary List */}
            <div className="max-h-[140px] overflow-y-auto space-y-1.5 pr-1">
              {itemsSummary.length > 0 ? (
                itemsSummary.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-1.5 rounded-lg bg-[#091126] border border-blue-900/40 text-xs"
                  >
                    <span className="font-medium text-white truncate mr-2">{item.itemName || item.name}</span>
                    <span className="font-mono font-bold text-cyan-300 shrink-0">×{item.qty}</span>
                  </div>
                ))
              ) : (
                <div className="p-2 text-xs text-slate-400 font-mono text-center">Standard Meal Booking</div>
              )}
            </div>

            {totalAmount != null && (
              <div className="flex items-center justify-between pt-2 mt-2 border-t border-blue-900/50 text-xs font-mono">
                <span className="text-slate-400">Total Billed:</span>
                <span className="text-sm font-black text-cyan-400">{formatINR(totalAmount)}</span>
              </div>
            )}
          </div>

          {/* Collection Instructions Notice */}
          <div className="p-2 rounded-lg bg-[#091126] border border-cyan-500/20 text-[10px] text-slate-300 flex items-center gap-2">
            <span className="text-base shrink-0">🪪</span>
            <span className="leading-tight">
              {disclaimer || "Present your RFID badge at the counter during meal time to collect your order."}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
