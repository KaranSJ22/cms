import React, { useState, useEffect } from "react";
import { KIOSK_CONTENT } from "../../config/kioskContent";

/**
 * Reusable Kiosk Header Component
 * Unifies brand logo, terminal title/subtitle, live system clock, and navigation/status actions
 */
export default function KioskHeader({
  subtitle = KIOSK_CONTENT.defaultSubtitle,
  leftContent = null,
  rightContent = null,
  showClock = true,
  className = "",
}) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    if (!showClock) return;
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, [showClock]);

  const formatDateTime = (date) => {
    const d = String(date.getDate()).padStart(2, "0");
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];
    const m = months[date.getMonth()];
    const y = date.getFullYear();
    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    const h = String(hours).padStart(2, "0");
    return `${d} ${m} ${y} | ${h}:${minutes} ${ampm}`;
  };

  return (
    <div className={`flex items-center justify-between px-2 pt-0.5 pb-2 border-b border-blue-900/40 select-none ${className}`}>
      {/* Left Action / Status Content */}
      <div className="flex items-center gap-2">
        {leftContent}
      </div>

      {/* Center: Brand / Logo */}
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-full bg-cyan-500/10 border-2 border-cyan-400 flex items-center justify-center shadow-[0_0_12px_rgba(6,182,212,0.35)] shrink-0">
          <svg className="w-4 h-4 text-cyan-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 2v20M2 2v8a4 4 0 0 0 4 4h0a4 4 0 0 0 4-4V2M6 2v20" />
          </svg>
        </div>
        <div className="text-left leading-tight">
          <h1 className="text-base sm:text-lg font-black text-white tracking-tight font-grotesk">
            {KIOSK_CONTENT.brandName}
          </h1>
          {subtitle && (
            <p className="text-[11px] text-cyan-300/80 font-mono">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Right Area: Optional extra controls + Real-time Clock */}
      <div className="flex items-center gap-2">
        {rightContent}
        {showClock && (
          <div className="text-xs font-mono font-medium text-slate-300/90 tracking-wider">
            {formatDateTime(currentTime)}
          </div>
        )}
      </div>
    </div>
  );
}
