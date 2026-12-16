import { useState } from "react";
import VirtualKeyboard from "../common/VirtualKeyboard";
import { kioskApi } from "../../api/kioskApi";

const labels = ["Current password", "New password", "Confirm new password"];

export default function CounterPasswordChange({ token, onFinish }) {
  const [values, setValues] = useState(["", "", ""]);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update(index, transform) {
    if (busy) return;
    setValues(old => old.map((value, i) => i === index ? transform(value).slice(0, 72) : value));
  }

  async function submit(event) {
    event?.preventDefault();
    if (busy) return;
    const [current, next, confirm] = values;
    if (!current) return setError("Enter your current password.");
    if (next.length < 6) return setError("Use 6–72 characters for your new password.");
    if (next === current) return setError("Choose a different password.");
    if (next !== confirm) return setError("New passwords do not match.");
    setBusy(true);
    setError("");
    try {
      await kioskApi.changePassword(token, current, next);
      onFinish("Password updated. Sign in again to start your shift.");
    } catch (err) {
      if ([401, 403].includes(err.response?.status)) {
        onFinish("Session ended. Sign in again.");
        return;
      }
      setError(err.response?.data?.MESSAGE || "Connect to CMS and try again. Password changes require a live connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="kiosk-screen p-3 text-white">
      <header className="flex items-center justify-between gap-2 pb-2">
        <h1 className="text-base font-bold">Change password to start your shift</h1>
        <button className="px-4 py-2 rounded-lg bg-slate-700 text-sm" disabled={busy} onClick={() => onFinish("")}>Sign out</button>
      </header>
      <div className="flex flex-1 min-h-0 gap-3">
        <form onSubmit={submit} autoComplete="off" className="w-[37%] overflow-y-auto p-3 rounded-2xl bg-[#0d1838] space-y-2">
          <p className="text-xs text-cyan-300">Online only · Use 6–72 characters</p>
          {labels.map((label, index) => (
            <label key={label} className="block text-xs text-slate-200">{label}
              <input type="password" autoComplete="off" value={values[index]} maxLength={72} disabled={busy}
                onFocus={() => setActive(index)} onChange={({ target: { value } }) => update(index, () => value)}
                className={'mt-1 block w-full rounded-lg p-2 border bg-slate-950 text-base ' +
                  (active === index ? 'border-cyan-400' : 'border-slate-600')} />
            </label>
          ))}
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          <button type="submit" disabled={busy} className="w-full bg-blue-600 font-bold py-2 rounded-lg text-sm">{busy ? "Saving…" : "Save password"}</button>
        </form>
        <div className="flex-1 rounded-2xl bg-[#0d1838] p-2">
          <VirtualKeyboard onChar={key => update(active, value => value + key)}
            onBackspace={() => update(active, value => value.slice(0, -1))}
            onSubmit={submit} submitDisabled={busy} submitLabel="Save" showClear={false} />
        </div>
      </div>
    </div>
  );
}
