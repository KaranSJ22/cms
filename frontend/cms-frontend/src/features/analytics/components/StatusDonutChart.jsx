import { ResponsiveContainer, PieChart, Pie, Tooltip } from "recharts";
import ChartTooltip from "./ChartTooltip";
import { CHART_PALETTE } from "../utils/chartHelpers";

/**
 * Reusable donut chart with side legend and center total count.
 */
export default function StatusDonutChart({
  data = [],
  nameKey,
  valueKey,
  centerLabel = "Total",
  secondaryFormatter = null,
  height = 280,
}) {
  const coloredData = data.map((row, idx) => ({
    ...row,
    fill: CHART_PALETTE[idx % CHART_PALETTE.length],
  }));

  const total = coloredData.reduce((acc, row) => acc + (Number(row[valueKey]) || 0), 0);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-4" style={{ minHeight: height }}>
      <div className="sm:col-span-3 relative" style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={coloredData}
              dataKey={valueKey}
              nameKey={nameKey}
              innerRadius="58%"
              outerRadius="85%"
              paddingAngle={3}
              stroke="#FFFFFF"
              strokeWidth={2}
            />
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {centerLabel}
          </span>
          <span className="text-xl font-black font-grotesk text-slate-900">
            {total.toLocaleString("en-IN")}
          </span>
        </div>
      </div>

      <div className="sm:col-span-2 space-y-2 max-h-[260px] overflow-y-auto pr-1">
        {coloredData.map((item, idx) => (
          <div
            key={`${item[nameKey]}-${idx}`}
            className="flex items-center justify-between gap-2 text-xs rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.fill }}
              />
              <span className="font-medium text-slate-700 truncate">{item[nameKey]}</span>
            </div>
            <div className="text-right shrink-0">
              <div className="font-bold font-grotesk text-slate-900">
                {Number(item[valueKey] || 0).toLocaleString("en-IN")}
              </div>
              {secondaryFormatter && (
                <div className="text-[10px] text-slate-500 font-mono">
                  {secondaryFormatter(item)}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
