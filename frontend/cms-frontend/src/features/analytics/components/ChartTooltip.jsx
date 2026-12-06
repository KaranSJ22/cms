/**
 * Reusable Recharts tooltip styled to match CMS Space Blue UI.
 */
export default function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter = null,
  valueFormatter = (v) => Number(v ?? 0).toLocaleString("en-IN"),
}) {
  if (!active || !payload || payload.length === 0) return null;

  const formattedLabel = labelFormatter ? labelFormatter(label) : label;

  return (
    <div className="bg-slate-950/95 text-white border border-slate-700 rounded-xl px-3.5 py-2.5 shadow-xl text-xs space-y-1.5 backdrop-blur-xs">
      {formattedLabel !== undefined && formattedLabel !== "" && (
        <div className="font-grotesk font-bold text-slate-200 border-b border-slate-800 pb-1">
          {formattedLabel}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.dataKey || entry.name}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || entry.payload?.fill || "#F97316" }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-semibold font-mono text-white">
              {valueFormatter(entry.value, entry)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
