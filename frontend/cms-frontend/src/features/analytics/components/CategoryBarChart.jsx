import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import ChartTooltip from "./ChartTooltip";

/**
 * Reusable bar chart supporting standard, stacked, and horizontal layouts.
 */
export default function CategoryBarChart({
  data = [],
  xKey,
  series = [],
  stacked = false,
  horizontal = false,
  xFormatter = (v) => v,
  valueFormatter = (v) => Number(v ?? 0).toLocaleString("en-IN"),
  height = 280,
}) {
  const stackId = stacked ? "stack" : undefined;

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout={horizontal ? "vertical" : "horizontal"}
          margin={{ top: 8, right: 16, left: horizontal ? 8 : 0, bottom: 4 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#E2E8F0"
            horizontal={!horizontal}
            vertical={horizontal}
          />
          {horizontal ? (
            <>
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={{ stroke: "#E2E8F0" }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey={xKey}
                width={120}
                tick={{ fontSize: 11, fill: "#334155" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={xFormatter}
              />
            </>
          ) : (
            <>
              <XAxis
                dataKey={xKey}
                tickFormatter={xFormatter}
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={{ stroke: "#E2E8F0" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
            </>
          )}
          <Tooltip
            content={
              <ChartTooltip
                labelFormatter={xFormatter}
                valueFormatter={valueFormatter}
              />
            }
          />
          {series.length > 1 && (
            <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
          )}
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              fill={s.color}
              stackId={stackId}
              radius={
                stacked
                  ? [0, 0, 0, 0]
                  : horizontal
                  ? [0, 6, 6, 0]
                  : [6, 6, 0, 0]
              }
              maxBarSize={42}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
