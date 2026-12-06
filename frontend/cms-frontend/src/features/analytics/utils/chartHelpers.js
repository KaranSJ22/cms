import { today, addDays } from "../../../utils/date";

export const CHART_PALETTE = Object.freeze([
  "#F97316", // Saffron Orange
  "#1E3A8A", // Deep Navy
  "#16A34A", // Emerald
  "#7C3AED", // Purple
  "#0284C7", // Sky Blue
  "#EAB308", // Amber
  "#DC2626", // Red
  "#64748B", // Slate
]);

export const ANALYTICS_TABS = Object.freeze([
  {
    key: "bookings",
    label: "Bookings & Revenue",
    chartKeys: ["bookingTrend", "channelMix", "fulfillmentFunnel"],
  },
  {
    key: "menu",
    label: "Menu & Kitchen",
    chartKeys: ["topItems", "serviceDemand", "peakHours", "capacityUtilization"],
  },
  {
    key: "finance",
    label: "Finance & Customers",
    chartKeys: ["customerTypeSplit", "walletFlow", "withdrawalStatus"],
  },
  {
    key: "operations",
    label: "Operations & Kiosks",
    chartKeys: ["officialPipeline", "kioskUsage"],
  },
]);

export const DATE_PRESETS = Object.freeze([
  { key: "TODAY", label: "Today", daysBack: 0 },
  { key: "7D", label: "7D", daysBack: 6 },
  { key: "30D", label: "30D", daysBack: 29 },
  { key: "90D", label: "90D", daysBack: 89 },
]);

export function getPresetRange(presetKey) {
  const end = today();
  const preset = DATE_PRESETS.find((p) => p.key === presetKey);
  if (!preset) {
    return { startDate: addDays(end, -29), endDate: end };
  }
  return {
    startDate: preset.daysBack === 0 ? end : addDays(end, -preset.daysBack),
    endDate: end,
  };
}

/**
 * Pivots long-format rows into wide Recharts-friendly objects.
 * Returns { data, series } where series lists discovered group keys & labels.
 */
export function pivotSeries(rows = [], xKey, groupKey, valueKey, labelKey = groupKey) {
  const rowMap = new Map();
  const seriesMap = new Map();

  for (const row of rows) {
    const xVal = row[xKey];
    const gCode = row[groupKey];
    if (xVal == null || gCode == null) continue;

    if (!rowMap.has(xVal)) {
      rowMap.set(xVal, { [xKey]: xVal });
    }
    const target = rowMap.get(xVal);
    target[gCode] = (Number(target[gCode]) || 0) + (Number(row[valueKey]) || 0);

    if (!seriesMap.has(gCode)) {
      seriesMap.set(gCode, row[labelKey] || gCode);
    }
  }

  const series = Array.from(seriesMap.entries()).map(([key, label], index) => ({
    key,
    label,
    color: CHART_PALETTE[index % CHART_PALETTE.length],
  }));

  return {
    data: Array.from(rowMap.values()),
    series,
  };
}

export function formatShortDate(isoDate) {
  if (!isoDate) return "";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return String(isoDate);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthLabel = months[Number(parts[1]) - 1] || parts[1];
  return `${parts[2]} ${monthLabel}`;
}

export function formatHourLabel(hour) {
  const num = Number(hour);
  if (!Number.isFinite(num)) return String(hour ?? "");
  return `${String(num).padStart(2, "0")}:00`;
}

export function sumBy(rows = [], key) {
  return rows.reduce((sum, row) => sum + (Number(row?.[key]) || 0), 0);
}
