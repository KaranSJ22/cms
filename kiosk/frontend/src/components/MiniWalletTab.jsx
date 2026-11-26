import { formatINR } from "../utils/formatters";

export default function MiniWalletTab({ wallet }) {
  if (!wallet) return null;

  return (
    <div className="h-full flex items-center justify-center p-2 select-none">
      <div className="bg-[#0d1838] border-2 border-blue-600/40 rounded-2xl p-4 shadow-xl max-w-sm w-full">
        <div className="flex items-center justify-between border-b border-blue-900/60 pb-2 mb-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <span>💳</span> Canteen Wallet Overview
          </h3>
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-800">
            Active Account
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between bg-[#091126] p-3 rounded-xl border border-blue-900/60">
            <span className="text-xs font-medium text-slate-400">Available Balance</span>
            <span className="text-xl font-extrabold text-emerald-400 font-mono">
              {formatINR(wallet.balance)}
            </span>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed text-center mt-1">
            Your wallet is charged automatically upon pre-booking confirmation. To recharge, visit the canteen cashier counter.
          </p>
        </div>
      </div>
    </div>
  );
}
