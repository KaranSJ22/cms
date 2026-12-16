import React, { useState, useEffect, useRef } from "react";
import VirtualKeyboard from "../common/VirtualKeyboard";
import KioskHeader from "../common/KioskHeader";

export default function CounterShiftLogin({
  staffSession,
  selectedCanteen,
  onSelectCanteen,
  onLogin,
  notice,
  canteensList = [],
  onExitMode,
}) {
  const [activeField, setActiveField] = useState("loginId"); // 'loginId' | 'password'
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const bufferRef = useRef("");
  const lastKeyTimeRef = useRef(0);
  const errorTimerRef = useRef(null);

  const showError = (msg) => {
    setError(msg);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => setError(null), 4000);
  };

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  // Background RFID card scan listener (Staff badge tap)
  useEffect(() => {
    const handleWindowKeyDown = (e) => {
      if (e.target instanceof HTMLInputElement && !e.target.readOnly) return;
      const now = Date.now();
      const isRapid = now - lastKeyTimeRef.current < 80;
      lastKeyTimeRef.current = now;

      if (e.key === "Enter") {
        const buffered = bufferRef.current.trim();
        bufferRef.current = "";
        if (buffered.length >= 2) {
          e.preventDefault();
          handleRfidScan(buffered.toUpperCase());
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
  }, []);

  const handleRfidScan = async (scannedUid) => {
    if (!scannedUid || loading) return;
    setLoading(true);
    setError(null);
    try {
      await onLogin({ rfidUid: scannedUid });
    } catch (err) {
      showError(err.message || "Staff badge not recognized or not authorized");
    } finally {
      setLoading(false);
    }
  };

  // Keyboard character handling directed to the active field
  const handleKeyClick = (char) => {
    if (activeField === "loginId") {
      setLoginId((prev) => prev + char);
    } else {
      setPassword((prev) => prev + char);
    }
  };

  const handleBackspace = () => {
    if (activeField === "loginId") {
      setLoginId((prev) => prev.slice(0, -1));
    } else {
      setPassword((prev) => prev.slice(0, -1));
    }
  };

  const handleSpace = () => {
    if (activeField === "loginId") {
      setLoginId((prev) => prev + " ");
    } else {
      setPassword((prev) => prev + " ");
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    const cleanId = loginId.trim();
    const cleanPwd = password;

    if (!cleanId) {
      showError("Please enter Staff Login ID or tap badge");
      setActiveField("loginId");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await onLogin({ loginId: cleanId, password: cleanPwd || undefined });
    } catch (err) {
      showError(err.message || "Invalid credentials or unauthorized role");
    } finally {
      setLoading(false);
    }
  };

  // ------------------------------------------------------------------
  // STEP 2: CANTEEN SELECTOR (Once authenticated)
  // ------------------------------------------------------------------
  if (staffSession?.user && !selectedCanteen) {
    const userRoles = staffSession.user.canteenRoles || [];
    const availableCanteens =
      userRoles.length > 0
        ? userRoles
        : canteensList.map((c) => ({
            canteenId: c.CANTEENID,
            canteenName: c.CANTEENNAME,
            canteenCode: c.CANTEENCODE,
            roleName: "Staff",
          }));

    return (
      <div className="h-screen w-screen bg-[#060c1d] flex flex-col justify-between p-4 select-none overflow-hidden text-white font-sans">
        {/* Header */}
        <KioskHeader
          subtitle="Select Canteen Counter"
          leftContent={
            <button
              type="button"
              onClick={onExitMode}
              className="px-3 py-1.5 bg-[#12234a] hover:bg-[#1a336b] text-cyan-300 text-xs font-bold rounded-xl border border-cyan-500/30 transition-all cursor-pointer active:scale-95 flex items-center gap-1"
            >
              ← Exit Shift
            </button>
          }
        />

        {/* Canteen Cards */}
        <div className="flex-1 my-3 flex items-center justify-center">
          <div className="grid grid-cols-2 gap-3 w-full max-w-2xl max-h-[70vh] overflow-y-auto p-1">
            {availableCanteens.map((c) => (
              <button
                key={c.canteenId}
                type="button"
                onClick={() => onSelectCanteen(c)}
                className="p-4 text-left rounded-2xl border border-blue-800/60 bg-[#0d1a38] hover:bg-[#142650] hover:border-cyan-400/80 transition-all group active:scale-[0.98] cursor-pointer shadow-lg"
              >
                <div className="text-[10px] font-bold text-cyan-400/80 group-hover:text-cyan-300 uppercase tracking-widest font-mono">
                  {c.canteenCode || `CANTEEN-${c.canteenId}`}
                </div>
                <div className="text-base font-black text-white mt-1 group-hover:text-cyan-400 font-grotesk">
                  {c.canteenName}
                </div>
                <div className="text-xs text-slate-400 mt-1 font-mono">
                  Role: <span className="text-slate-300">{c.roleName || "Counter Operator"}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="text-center text-xs text-slate-400 font-mono pb-1">
          Signed in as <span className="text-cyan-400 font-bold">{staffSession.user.fullName}</span> ({staffSession.user.loginId})
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // STEP 1: LOGIN (2-Column Landscape UI tailored for 7-inch display)
  // ------------------------------------------------------------------
  return (
    <div className="h-screen w-screen bg-[#070e24] flex flex-col justify-between p-2.5 sm:p-3 select-none overflow-hidden text-white font-sans">
      {/* ---------------- Top Header Bar ---------------- */}
      <KioskHeader
        subtitle="Canteen Counter Terminal"
        leftContent={
          <button
            type="button"
            onClick={onExitMode}
            className="px-2.5 py-1 bg-[#101e42] hover:bg-[#192f66] text-cyan-300 text-xs font-bold rounded-xl border border-blue-900/60 transition-all cursor-pointer active:scale-95 flex items-center gap-1 shadow-sm"
            title="Return to Employee Self-Service"
          >
            ← Kiosk
          </button>
        }
      />

      {/* ---------------- Main Content: 2-Column Grid ---------------- */}
      <div className="flex-1 flex gap-2.5 sm:gap-3 min-h-0">
        {/* ========================================================= */}
        {/* LEFT COLUMN: Login Card (~36% Width)                      */}
        {/* ========================================================= */}
        <div className="w-[36%] bg-[#0d1838] border-2 border-blue-600/40 rounded-2xl p-3 flex flex-col justify-between shadow-2xl relative">
          <div>
            <h2 className="text-lg font-black text-white tracking-tight font-grotesk">
              Login
            </h2>
            <p className="text-[11px] text-slate-400 font-mono mb-2">
              {notice || "Enter your credentials"}
            </p>

            {/* Error banner if active */}
            {error && (
              <div
                onClick={() => setError(null)}
                className="mb-2 p-1.5 rounded-xl bg-rose-950/90 border border-rose-500 text-rose-200 text-[10px] font-bold text-center font-mono cursor-pointer animate-pulse truncate"
                title="Tap to dismiss"
              >
                {error}
              </div>
            )}

            {/* Input 1: Username / Employee ID */}
            <div className="mb-2">
              <div
                onClick={() => setActiveField("loginId")}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#091126] border-2 transition-all cursor-text ${
                  activeField === "loginId"
                    ? "border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.4)]"
                    : "border-blue-900/50 hover:border-blue-700/60"
                }`}
              >
                <svg className={`w-4 h-4 shrink-0 ${activeField === "loginId" ? "text-cyan-400" : "text-slate-500"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <input
                  type="text"
                  value={loginId}
                  inputMode="none"
                  readOnly
                  placeholder="Username / Employee ID"
                  className="w-full bg-transparent text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 outline-none select-none cursor-pointer"
                />
              </div>
            </div>

            {/* Input 2: Password / Shift PIN */}
            <div className="mb-2">
              <div
                onClick={() => setActiveField("password")}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#091126] border-2 transition-all cursor-text ${
                  activeField === "password"
                    ? "border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.4)]"
                    : "border-blue-900/50 hover:border-blue-700/60"
                }`}
              >
                <svg className={`w-4 h-4 shrink-0 ${activeField === "password" ? "text-cyan-400" : "text-slate-500"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  inputMode="none"
                  readOnly
                  placeholder="Password"
                  className="w-full bg-transparent text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 outline-none select-none cursor-pointer tracking-wider"
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowPassword(!showPassword);
                  }}
                  className="p-0.5 text-slate-400 hover:text-cyan-300 transition-colors"
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Actions: Big Login Button + RFID Badge Hint */}
          <div className="space-y-1.5 pt-1">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || !loginId.trim()}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 active:scale-[0.98] text-white text-xs sm:text-sm font-black tracking-wide font-grotesk shadow-[0_0_15px_rgba(6,182,212,0.35)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <span>Login</span>
              )}
            </button>

            <div className="text-center text-[10px] text-cyan-400/80 font-mono flex items-center justify-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping inline-block" />
              <span>Or tap staff badge on reader</span>
            </div>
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
            onSubmit={handleSubmit}
            submitLabel="Enter"
            submitDisabled={loading}
            defaultUppercase={false}
            showClear={false}
          />
        </div>
      </div>
    </div>
  );
}
