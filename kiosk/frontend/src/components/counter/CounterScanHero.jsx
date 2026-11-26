import React, { useEffect, useRef } from "react";
import VirtualKeyboard from "../common/VirtualKeyboard";

export default function CounterScanHero({
  identifier,
  setIdentifier,
  onScan,
  loading,
  error,
  inputRef,
  disabled = false,
  onDismissError,
}) {
  const bufferRef = useRef("");
  const lastKeyTimeRef = useRef(0);

  // Global RFID keystroke capture buffer for hardware card scanners
  useEffect(() => {
    if (disabled) return;
    inputRef?.current?.focus();

    const handleWindowKeyDown = (e) => {
      if (disabled) return;

      const now = Date.now();
      const isRapid = now - lastKeyTimeRef.current < 80;
      lastKeyTimeRef.current = now;

      if (e.key === "Enter") {
        const buffered = bufferRef.current.trim();
        bufferRef.current = "";
        if (buffered.length >= 2) {
          e.preventDefault();
          onScan(buffered.toUpperCase());
        }
      } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (isRapid || bufferRef.current.length === 0) {
          bufferRef.current += e.key;
        } else {
          bufferRef.current = e.key;
        }
      }
    };

    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  }, [disabled, onScan, inputRef]);

  const handleKeyClick = (char) => {
    if (onDismissError) onDismissError();
    setIdentifier((prev) => (prev + char).toUpperCase());
  };

  const handleBackspace = () => {
    setIdentifier((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setIdentifier("");
  };

  const handleSpace = () => {
    setIdentifier((prev) => prev + " ");
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    const clean = (identifier || "").trim().toUpperCase();
    if (!clean || loading || disabled) return;
    onScan(clean);
  };

  return (
    <div className="h-full w-full flex gap-2.5 sm:gap-3 select-none overflow-hidden text-white font-sans">
      {/* ========================================================= */}
      {/* LEFT COLUMN: Scan / Input Control Card (~36% Width)        */}
      {/* ========================================================= */}
      <div className="w-[36%] bg-[#0d1838] border-2 border-blue-600/40 rounded-2xl p-3 flex flex-col justify-between shadow-2xl relative">
        <div>
          <h2 className="text-lg font-black text-white tracking-tight font-grotesk">
            Serving Counter
          </h2>
          <p className="text-[11px] text-slate-400 font-mono mb-2">
            Scan Badge or Enter Token
          </p>

          {/* Error Banner */}
          {error && (
            <div
              onClick={() => onDismissError && onDismissError()}
              className="mb-2 p-1.5 rounded-xl bg-rose-950/90 border border-rose-500 text-rose-200 text-[10px] font-bold text-center font-mono cursor-pointer animate-pulse truncate"
              title="Tap to dismiss"
            >
              {error.message || error}
            </div>
          )}

          {/* Smart Card Pulse Indicator */}
          <div className="my-1.5 p-2 rounded-xl bg-[#091126] border border-blue-900/50 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-cyan-500/10 border border-cyan-400/50 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-cyan-400 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
            </div>
            <div className="text-[10px] text-slate-300 font-mono leading-tight">
              <span className="text-cyan-300 font-bold block">RFID Scanner Active</span>
              <span>Tap badge on reader anytime</span>
            </div>
          </div>

          {/* Input Box for Token or Badge ID */}
          <div className="mt-2.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block mb-1">
              Token Number / Staff ID
            </label>
            <div className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-[#091126] border-2 border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.4)] transition-all">
              <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
              </svg>
              <input
                ref={inputRef}
                type="text"
                value={identifier}
                inputMode="none"
                readOnly
                placeholder="e.g. 042 / TAP CARD"
                className="w-full bg-transparent text-xs sm:text-sm font-mono font-bold text-white placeholder:text-slate-600 outline-none select-none tracking-wider"
              />
              {identifier && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleClear}
                  className="p-0.5 text-slate-400 hover:text-rose-400 text-xs font-bold font-mono transition-colors"
                  title="Clear"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Actions: Resolve Order Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading || !identifier.trim() || disabled}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 active:scale-[0.98] text-white text-xs sm:text-sm font-black tracking-wide font-grotesk shadow-[0_0_15px_rgba(6,182,212,0.35)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
          >
            {loading ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Resolving Order...</span>
              </>
            ) : (
              <span>Resolve Order ➔</span>
            )}
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* RIGHT COLUMN: Reusable Touch Keyboard (~64% Width)        */}
      {/* ========================================================= */}
      <div className="w-[64%] bg-[#0d1838] border-2 border-blue-600/40 rounded-2xl p-2 sm:p-2.5 flex flex-col justify-between shadow-2xl">
        <VirtualKeyboard
          onChar={handleKeyClick}
          onBackspace={handleBackspace}
          onSpace={handleSpace}
          onClear={handleClear}
          onSubmit={handleSubmit}
          submitLabel="Enter"
          submitDisabled={loading || !identifier.trim() || disabled}
          defaultUppercase={true}
          showClear={true}
        />
      </div>
    </div>
  );
}
