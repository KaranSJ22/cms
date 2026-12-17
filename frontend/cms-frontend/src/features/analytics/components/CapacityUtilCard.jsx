import { formatDate } from "../../../utils/date";

/**
 * Compact capacity utilization list with color-coded progress bars.
 */
export default function CapacityUtilCard({ rows = [] }) {
  const getBarColor = (pct) => {
    if (pct >= 90) return "bg-red-500";
    if (pct >= 70) return "bg-amber-500";
    return "bg-emerald-500";
  };

  return (
    <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
      {rows.map((row) => {
        const pct = Math.min(100, Math.max(0, Number(row.UTILIZATION_PCT) || 0));
        return (
          <div
            key={`${row.DAYMENUID}-${row.SERVDATE}`}
            className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="font-bold text-slate-900 truncate block">
                  {row.ITEMNAME}
                </span>
                <span className="text-[11px] text-slate-500">
                  {row.CANTEENNAME} • {row.SERVNAME} • {formatDate(row.SERVDATE)}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="font-bold font-grotesk text-slate-900">
                  {row.BOOKED_QTY} / {row.AVAILQTY}
                </span>
                <span className="block text-[11px] font-mono text-slate-500">
                  {pct.toFixed(1)}%
                </span>
              </div>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${getBarColor(pct)}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
