import api from "../../../config/axios";

export const CHART_ENDPOINTS = Object.freeze({
  bookingTrend: "booking-trend",
  channelMix: "channel-mix",
  fulfillmentFunnel: "fulfillment-funnel",
  customerTypeSplit: "customer-type-split",
  walletFlow: "wallet-flow",
  withdrawalStatus: "withdrawal-status",
  topItems: "top-items",
  serviceDemand: "service-demand",
  peakHours: "peak-hours",
  capacityUtilization: "capacity-utilization",
  officialPipeline: "official-pipeline",
  kioskUsage: "kiosk-usage",
});

/**
 * Fetches rows for a single chart endpoint from `/api/charts/:slug`.
 * Accessible to all authenticated roles and customer types.
 */
export async function fetchChart(chartKey, params = {}) {
  const slug = CHART_ENDPOINTS[chartKey];
  if (!slug) {
    throw new Error(`Unknown chart key: ${chartKey}`);
  }

  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== "" && value !== null && value !== undefined)
  );

  const res = await api.get(`/charts/${slug}`, { params: cleanParams });
  return Array.isArray(res.data?.DATA) ? res.data.DATA : [];
}
