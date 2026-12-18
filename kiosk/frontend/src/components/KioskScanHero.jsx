import { useEffect, useRef, useState } from "react";
import VirtualKeyboard from "./common/VirtualKeyboard";
import KioskHeader from "./common/KioskHeader";
import { KIOSK_CONTENT } from "../config/kioskContent";

export default function KioskScanHero({
  loading,
  error,
  handleScan,
  handlePasswordLogin,
  onSwitchToStaff,
}) {
  const [mode, setMode] = useState("rfid");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [activeField, setActiveField] = useState("loginId");
  const onRfidTapRef = useRef(handleScan);
  const modeRef = useRef(mode);

  useEffect(() => {
    onRfidTapRef.current = handleScan;
  }, [handleScan]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // RFID UIDs arrive from the kiosk agent's reader event stream, never from typed text.
  useEffect(() => {
    const stream = new EventSource("/api/kiosk/system/rfid/stream");
    stream.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.rfidUid && modeRef.current === "rfid") {
          onRfidTapRef.current(message.rfidUid);
        }
      } catch {
        // Ignore the stream's connection status and malformed events.
      }
    };
    return () => stream.close();
  }, []);

  const clearPasswordForm = () => {
    setLoginId("");
    setPassword("");
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setLoginId("");
    setPassword("");
    setActiveField("loginId");
  };

  const handleKeyboardChar = (char) => {
    if (activeField === "password") {
      setPassword((value) => value + char);
    } else {
      setLoginId((value) => (value + char).toUpperCase());
    }
  };

  const handleBackspace = () => {
    if (activeField === "password") setPassword((value) => value.slice(0, -1));
    else setLoginId((value) => value.slice(0, -1));
  };

  const handleClear = () => {
    if (activeField === "password") setPassword("");
    else setLoginId("");
  };

  const submitPasswordLogin = async (event) => {
    event?.preventDefault?.();
    if (loading || !loginId.trim() || !password) return;
    try {
      await handlePasswordLogin({ LOGINID: loginId.trim(), PASSWORD: password });
      clearPasswordForm();
    } catch {
      setPassword("");
    }
  };

  return (
    <div className="kiosk-screen p-2.5 sm:p-3">
      <KioskHeader
        subtitle={KIOSK_CONTENT.selfService.subtitle}
        leftContent={
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-kiosk-pill border border-blue-800/60 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[11px] font-bold text-slate-300 font-mono tracking-wider">
                {KIOSK_CONTENT.selfService.deviceBadge}
              </span>
            </div>
            {onSwitchToStaff && (
              <button
                type="button"
                onClick={onSwitchToStaff}
                className="kiosk-pill-btn rounded-xl"
                title={KIOSK_CONTENT.selfService.switchToStaffTooltip}
              >
                <span>{KIOSK_CONTENT.selfService.switchToStaffLabel}</span>
              </button>
            )}
          </div>
        }
      />

      <div className="flex-1 flex gap-2.5 sm:gap-3 min-h-0 pt-2">
        <section className="w-[36%] bg-[#0d1838] border-2 border-blue-600/40 rounded-2xl p-3 flex flex-col justify-between shadow-2xl min-h-0">
          <div>
            <h2 className="text-lg font-black text-white tracking-tight font-grotesk">Welcome</h2>
            <p className="text-[11px] text-slate-400 font-mono mb-2">Choose how to sign in</p>

            <div className="grid grid-cols-2 gap-1.5 mb-3">
              <button
                type="button"
                onClick={() => handleModeChange("rfid")}
                className={`rounded-lg py-2 px-1 text-[10px] sm:text-xs font-bold border ${mode === "rfid" ? "bg-cyan-500 text-slate-950 border-cyan-300" : "bg-[#091126] text-slate-300 border-blue-900/60"}`}
              >
                RFID card
              </button>
              <button
                type="button"
                onClick={() => handleModeChange("password")}
                className={`rounded-lg py-2 px-1 text-[10px] sm:text-xs font-bold border ${mode === "password" ? "bg-cyan-500 text-slate-950 border-cyan-300" : "bg-[#091126] text-slate-300 border-blue-900/60"}`}
              >
                Login ID + password
              </button>
            </div>

            {error && (
              <div role="alert" className="mb-2 p-1.5 rounded-xl bg-rose-950/90 border border-rose-500 text-rose-200 text-[10px] font-bold text-center font-mono">
                {error.message || error}
              </div>
            )}

            {mode === "rfid" ? (
              <div className="mt-2 p-3 rounded-xl bg-[#091126] border border-blue-900/50 text-center">
                <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-cyan-500/10 border border-cyan-400/50 flex items-center justify-center">
                  <svg className="w-6 h-6 text-cyan-400 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <p className="text-xs text-cyan-300 font-bold">Tap your RFID card</p>
                <p className="text-[10px] text-slate-400 mt-1">Login IDs cannot be used in this mode.</p>
                {loading && <p className="text-[10px] text-slate-300 mt-2">Verifying card…</p>}
              </div>
            ) : (
              <form onSubmit={submitPasswordLogin} className="space-y-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Login ID</label>
                <input
                  value={loginId}
                  onChange={(event) => setLoginId(event.target.value.toUpperCase())}
                  onFocus={() => setActiveField("loginId")}
                  autoComplete="username"
                  readOnly
                  className={`w-full rounded-lg bg-[#091126] px-2.5 py-2 text-sm font-mono text-white outline-none border ${activeField === "loginId" ? "border-cyan-400" : "border-blue-900/60"}`}
                  placeholder="Enter login ID"
                />
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  onFocus={() => setActiveField("password")}
                  autoComplete="current-password"
                  readOnly
                  className={`w-full rounded-lg bg-[#091126] px-2.5 py-2 text-sm font-mono text-white outline-none border ${activeField === "password" ? "border-cyan-400" : "border-blue-900/60"}`}
                  placeholder="Enter password"
                />
                <p className="text-[10px] text-slate-400">Password sign-in is for contract employees and visitors. It requires a connection.</p>
                <button
                  type="submit"
                  disabled={loading || !loginId.trim() || !password}
                  className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black disabled:opacity-50"
                >
                  {loading ? "Signing in…" : "Sign in"}
                </button>
              </form>
            )}
          </div>
        </section>

        <section className="w-[64%] bg-[#0d1838] border-2 border-blue-600/40 rounded-2xl p-2 sm:p-2.5 flex flex-col justify-between shadow-2xl min-h-0">
          {mode === "password" ? (
            <VirtualKeyboard
              key={activeField}
              onChar={handleKeyboardChar}
              onBackspace={handleBackspace}
              onClear={handleClear}
              onSubmit={submitPasswordLogin}
              submitLabel="Sign in"
              submitDisabled={loading || !loginId.trim() || !password}
              loading={loading}
              defaultUppercase={activeField === "loginId"}
              showClear
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-bold text-white">Ready for RFID tap</p>
              <p className="text-xs text-slate-400 mt-2">For contract employees and visitors, choose Login ID + password to sign in without a card.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
