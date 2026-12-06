import { useState, useEffect, useCallback, useMemo } from "react";
import { getActiveCanteens } from "../../dayslot/api/daySlotsApi";
import { fetchChart } from "../api/chartsApi";
import { ANALYTICS_TABS, getPresetRange } from "../utils/chartHelpers";

export function useAnalyticsCharts() {
  const initialRange = useMemo(() => getPresetRange("30D"), []);

  const [activeTab, setActiveTab] = useState("bookings");
  const [preset, setPreset] = useState("30D");
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [canteenId, setCanteenId] = useState("");
  const [topItemsLimit, setTopItemsLimit] = useState(10);

  const [canteens, setCanteens] = useState([]);
  const [chartData, setChartData] = useState({});
  const [chartErrors, setChartErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  const dateRangeError =
    startDate && endDate && startDate > endDate
      ? "Start date cannot be later than end date."
      : null;

  useEffect(() => {
    getActiveCanteens()
      .then((list) => setCanteens(Array.isArray(list) ? list : []))
      .catch(() => setCanteens([]));
  }, []);

  const currentTabConfig = useMemo(
    () => ANALYTICS_TABS.find((t) => t.key === activeTab) || ANALYTICS_TABS[0],
    [activeTab]
  );

  useEffect(() => {
    if (dateRangeError) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const baseParams = {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      canteenId: canteenId || undefined,
    };

    const keys = currentTabConfig.chartKeys;

    Promise.allSettled(
      keys.map((key) => {
        const params = key === "topItems" ? { ...baseParams, limit: topItemsLimit } : baseParams;
        return fetchChart(key, params);
      })
    ).then((results) => {
      if (cancelled) return;

      const nextData = {};
      const nextErrors = {};

      results.forEach((result, index) => {
        const key = keys[index];
        if (result.status === "fulfilled") {
          nextData[key] = result.value;
          nextErrors[key] = null;
        } else {
          nextData[key] = [];
          nextErrors[key] =
            result.reason?.response?.data?.MESSAGE || "Failed to load chart data.";
        }
      });

      setChartData((prev) => ({ ...prev, ...nextData }));
      setChartErrors((prev) => ({ ...prev, ...nextErrors }));
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [currentTabConfig, startDate, endDate, canteenId, topItemsLimit, dateRangeError, refreshTick]);

  const applyPreset = useCallback((presetKey) => {
    const range = getPresetRange(presetKey);
    setPreset(presetKey);
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  }, []);

  const updateStartDate = useCallback((val) => {
    setPreset("CUSTOM");
    setStartDate(val);
  }, []);

  const updateEndDate = useCallback((val) => {
    setPreset("CUSTOM");
    setEndDate(val);
  }, []);

  const refresh = useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  return {
    activeTab,
    setActiveTab,
    preset,
    applyPreset,
    startDate,
    setStartDate: updateStartDate,
    endDate,
    setEndDate: updateEndDate,
    canteenId,
    setCanteenId,
    topItemsLimit,
    setTopItemsLimit,
    canteens,
    chartData,
    chartErrors,
    loading,
    dateRangeError,
    refresh,
  };
}
