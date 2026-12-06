import { useMemo } from "react";
import {
  ChartBarSquareIcon,
  ArrowPathIcon,
  PrinterIcon,
  TicketIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  BanknotesIcon,
  FireIcon,
  ClockIcon,
  UsersIcon,
  WalletIcon,
  SparklesIcon,
  ComputerDesktopIcon,
} from "@heroicons/react/24/outline";
import PageHeader from "../../../components/common/PageHeader";
import StatCard from "../../../components/common/StatCard";
import { formatINR } from "../../../utils/formatters";
import { useAnalyticsCharts } from "../hooks/useAnalyticsCharts";
import {
  ANALYTICS_TABS,
  CHART_PALETTE,
  formatHourLabel,
  pivotSeries,
  sumBy,
} from "../utils/chartHelpers";
import AnalyticsFilterBar from "../components/AnalyticsFilterBar";
import ChartCard from "../components/ChartCard";
import TrendAreaChart from "../components/TrendAreaChart";
import CategoryBarChart from "../components/CategoryBarChart";
import StatusDonutChart from "../components/StatusDonutChart";
import CapacityUtilCard from "../components/CapacityUtilCard";

export default function AnalyticsPage() {
  const {
    activeTab,
    setActiveTab,
    preset,
    applyPreset,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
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
  } = useAnalyticsCharts();

  const bookingTrend = chartData.bookingTrend || [];
  const fulfillmentFunnel = chartData.fulfillmentFunnel || [];
  const topItems = chartData.topItems || [];
  const serviceDemand = chartData.serviceDemand || [];
  const peakHours = chartData.peakHours || [];
  const capacityUtilization = chartData.capacityUtilization || [];
  const customerTypeSplit = chartData.customerTypeSplit || [];
  const walletFlow = chartData.walletFlow || [];
  const withdrawalStatus = chartData.withdrawalStatus || [];
  const officialPipeline = chartData.officialPipeline || [];
  const kioskUsage = chartData.kioskUsage || [];

  const pivotedChannelMix = useMemo(
    () =>
      pivotSeries(
        chartData.channelMix || [],
        "CANTEENNAME",
        "BOOKTYPECODE",
        "BOOKING_COUNT",
        "BOOKTYPENAME"
      ),
    [chartData.channelMix]
  );

  const pivotedWalletFlow = useMemo(
    () =>
      pivotSeries(
        chartData.walletFlow || [],
        "TXN_DATE",
        "STATUSCODE",
        "TOTAL_AMOUNT",
        "STATUSNAME"
      ),
    [chartData.walletFlow]
  );

  const peakHourSummary = useMemo(() => {
    const rows = chartData.peakHours || [];
    if (rows.length === 0) return { orders: 0, label: "No served orders" };
    const top = rows.reduce(
      (best, row) => ((row.ORDERS_SERVED || 0) > (best.ORDERS_SERVED || 0) ? row : best),
      rows[0]
    );
    return {
      orders: top.ORDERS_SERVED || 0,
      label: `Peak at ${formatHourLabel(top.SERVE_HOUR)}`,
    };
  }, [chartData.peakHours]);

  return (
    <div className="space-y-6 font-inter print:p-0">
      <PageHeader
        badge="CAMPUS ANALYTICS • REAL-TIME INSIGHTS"
        badgeVariant="orange"
        title="Analytics & Performance Charts"
        subtitle="Explore booking trends, meal demand, wallet cashflow, capacity utilization, and kiosk throughput across campus canteens."
        icon={ChartBarSquareIcon}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-orange-500 hover:bg-orange-600 text-slate-950 transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <PrinterIcon className="w-4 h-4" />
              <span>Print</span>
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2 print:hidden" role="tablist" aria-label="Analytics categories">
          {ANALYTICS_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold font-grotesk transition-all cursor-pointer ${
                  isActive
                    ? "bg-orange-500 text-slate-950 shadow-sm"
                    : "bg-slate-900/80 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700/80"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </PageHeader>

      <AnalyticsFilterBar
        preset={preset}
        onSelectPreset={applyPreset}
        startDate={startDate}
        onStartDateChange={setStartDate}
        endDate={endDate}
        onEndDateChange={setEndDate}
        canteenId={canteenId}
        onCanteenChange={setCanteenId}
        canteens={canteens}
        dateRangeError={dateRangeError}
      />

      {/* ── Tab 1: Bookings & Revenue ── */}
      {activeTab === "bookings" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Bookings"
              value={sumBy(bookingTrend, "TOTAL_BOOKINGS").toLocaleString("en-IN")}
              icon={TicketIcon}
              color="blue"
              loading={loading}
            />
            <StatCard
              title="Meals Served"
              value={sumBy(bookingTrend, "SERVED_COUNT").toLocaleString("en-IN")}
              icon={CheckCircleIcon}
              color="emerald"
              loading={loading}
            />
            <StatCard
              title="No-Show / Cancelled"
              value={`${sumBy(bookingTrend, "NOSHOW_COUNT")} / ${sumBy(bookingTrend, "CANCELLED_COUNT")}`}
              icon={ExclamationCircleIcon}
              color="purple"
              loading={loading}
            />
            <StatCard
              title="Recognized Revenue"
              value={formatINR(sumBy(bookingTrend, "RECOGNIZED_REVENUE"))}
              icon={BanknotesIcon}
              color="orange"
              loading={loading}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ChartCard
              title="Daily Bookings & Status Trend"
              subtitle="Daily volume across served, active pre-booked, no-show, and cancelled orders."
              loading={loading}
              error={chartErrors.bookingTrend}
              isEmpty={bookingTrend.length === 0}
              onRetry={refresh}
              className="lg:col-span-2"
            >
              <TrendAreaChart
                data={bookingTrend}
                xKey="SERVDATE"
                series={[
                  { key: "SERVED_COUNT", label: "Served", color: "#16A34A" },
                  { key: "CREATED_COUNT", label: "Booked", color: "#1E3A8A" },
                  { key: "NOSHOW_COUNT", label: "No-Show", color: "#EAB308" },
                  { key: "CANCELLED_COUNT", label: "Cancelled", color: "#DC2626" },
                ]}
              />
            </ChartCard>

            <ChartCard
              title="Booking Channel Mix by Canteen"
              subtitle="Comparison of Pre-Booking (PB), Kiosk (KS), and Walk-In (WI) channels."
              loading={loading}
              error={chartErrors.channelMix}
              isEmpty={pivotedChannelMix.data.length === 0}
              onRetry={refresh}
            >
              <CategoryBarChart
                data={pivotedChannelMix.data}
                xKey="CANTEENNAME"
                series={pivotedChannelMix.series}
                stacked
              />
            </ChartCard>

            <ChartCard
              title="Order Fulfillment Funnel"
              subtitle="Distribution of bookings by current fulfillment status and order value."
              loading={loading}
              error={chartErrors.fulfillmentFunnel}
              isEmpty={fulfillmentFunnel.length === 0}
              onRetry={refresh}
            >
              <StatusDonutChart
                data={fulfillmentFunnel}
                nameKey="STATUSNAME"
                valueKey="BOOKING_COUNT"
                centerLabel="Bookings"
                secondaryFormatter={(row) => formatINR(row.TOTAL_AMOUNT)}
              />
            </ChartCard>
          </div>
        </div>
      )}

      {/* ── Tab 2: Menu & Kitchen ── */}
      {activeTab === "menu" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Top Dish Qty"
              value={(topItems[0]?.TOTAL_QTY_SOLD || 0).toLocaleString("en-IN")}
              subtitle={topItems[0]?.ITEMNAME || "No items sold"}
              icon={FireIcon}
              color="orange"
              loading={loading}
            />
            <StatCard
              title="Plates Ordered"
              value={sumBy(serviceDemand, "PLATES_QTY").toLocaleString("en-IN")}
              icon={TicketIcon}
              color="blue"
              loading={loading}
            />
            <StatCard
              title="Peak Hour Volume"
              value={peakHourSummary.orders.toLocaleString("en-IN")}
              subtitle={peakHourSummary.label}
              icon={ClockIcon}
              color="emerald"
              loading={loading}
            />
            <StatCard
              title="Tracked Day Menus"
              value={capacityUtilization.length.toLocaleString("en-IN")}
              icon={ChartBarSquareIcon}
              color="purple"
              loading={loading}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ChartCard
              title="Top Selling Menu Items"
              subtitle="Ranked by total quantity sold in the selected window."
              loading={loading}
              error={chartErrors.topItems}
              isEmpty={topItems.length === 0}
              onRetry={refresh}
              headerAction={
                <select
                  aria-label="Top items limit"
                  value={topItemsLimit}
                  onChange={(e) => setTopItemsLimit(Number(e.target.value))}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <option value={5}>Top 5</option>
                  <option value={10}>Top 10</option>
                  <option value={20}>Top 20</option>
                </select>
              }
            >
              <CategoryBarChart
                data={topItems}
                xKey="ITEMNAME"
                horizontal
                series={[{ key: "TOTAL_QTY_SOLD", label: "Qty Sold", color: CHART_PALETTE[0] }]}
              />
            </ChartCard>

            <ChartCard
              title="Meal Service Demand"
              subtitle="Plates and booking counts across Breakfast, Lunch, Snacks, and Dinner."
              loading={loading}
              error={chartErrors.serviceDemand}
              isEmpty={serviceDemand.length === 0}
              onRetry={refresh}
            >
              <CategoryBarChart
                data={serviceDemand}
                xKey="SERVNAME"
                series={[
                  { key: "PLATES_QTY", label: "Plates", color: CHART_PALETTE[0] },
                  { key: "BOOKINGS", label: "Bookings", color: CHART_PALETTE[1] },
                ]}
              />
            </ChartCard>

            <ChartCard
              title="Peak Serving Hours"
              subtitle="Hourly serving counter throughput based on actual served timestamps."
              loading={loading}
              error={chartErrors.peakHours}
              isEmpty={peakHours.length === 0}
              onRetry={refresh}
            >
              <CategoryBarChart
                data={peakHours}
                xKey="SERVE_HOUR"
                xFormatter={formatHourLabel}
                series={[
                  { key: "ORDERS_SERVED", label: "Orders Served", color: CHART_PALETTE[2] },
                  { key: "ITEMS_SERVED", label: "Items Served", color: CHART_PALETTE[4] },
                ]}
              />
            </ChartCard>

            <ChartCard
              title="Day-Menu Capacity Utilization"
              subtitle="Booked quantity vs. published kitchen capacity across active slots."
              loading={loading}
              error={chartErrors.capacityUtilization}
              isEmpty={capacityUtilization.length === 0}
              onRetry={refresh}
            >
              <CapacityUtilCard rows={capacityUtilization} />
            </ChartCard>
          </div>
        </div>
      )}

      {/* ── Tab 3: Finance & Customers ── */}
      {activeTab === "finance" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Active Customers"
              value={sumBy(customerTypeSplit, "UNIQUE_CUSTOMERS").toLocaleString("en-IN")}
              icon={UsersIcon}
              color="blue"
              loading={loading}
            />
            <StatCard
              title="Customer Spend"
              value={formatINR(sumBy(customerTypeSplit, "TOTAL_SPEND"))}
              icon={BanknotesIcon}
              color="orange"
              loading={loading}
            />
            <StatCard
              title="Wallet Transactions"
              value={sumBy(walletFlow, "TXN_COUNT").toLocaleString("en-IN")}
              icon={WalletIcon}
              color="emerald"
              loading={loading}
            />
            <StatCard
              title="Withdrawal Requests"
              value={sumBy(withdrawalStatus, "REQUEST_COUNT").toLocaleString("en-IN")}
              subtitle={formatINR(sumBy(withdrawalStatus, "TOTAL_AMOUNT"))}
              icon={CheckCircleIcon}
              color="purple"
              loading={loading}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ChartCard
              title="Daily Wallet Cashflow"
              subtitle="Daily wallet transaction volume grouped by transaction status."
              loading={loading}
              error={chartErrors.walletFlow}
              isEmpty={pivotedWalletFlow.data.length === 0}
              onRetry={refresh}
              className="lg:col-span-2"
            >
              <TrendAreaChart
                data={pivotedWalletFlow.data}
                xKey="TXN_DATE"
                series={pivotedWalletFlow.series}
                valueFormatter={(v) => formatINR(v)}
              />
            </ChartCard>

            <ChartCard
              title="Spend by Customer Category"
              subtitle="Total meal spend across Permanent, Contract, OCE, and Visitor segments."
              loading={loading}
              error={chartErrors.customerTypeSplit}
              isEmpty={customerTypeSplit.length === 0}
              onRetry={refresh}
            >
              <CategoryBarChart
                data={customerTypeSplit}
                xKey="CTYPENAME"
                series={[{ key: "TOTAL_SPEND", label: "Total Spend", color: CHART_PALETTE[1] }]}
                valueFormatter={(v) => formatINR(v)}
              />
            </ChartCard>

            <ChartCard
              title="Withdrawal Request Breakdown"
              subtitle="Wallet withdrawal requests and cumulative amounts by approval status."
              loading={loading}
              error={chartErrors.withdrawalStatus}
              isEmpty={withdrawalStatus.length === 0}
              onRetry={refresh}
            >
              <StatusDonutChart
                data={withdrawalStatus}
                nameKey="STATUSNAME"
                valueKey="REQUEST_COUNT"
                centerLabel="Requests"
                secondaryFormatter={(row) => formatINR(row.TOTAL_AMOUNT)}
              />
            </ChartCard>
          </div>
        </div>
      )}

      {/* ── Tab 4: Operations & Kiosks ── */}
      {activeTab === "operations" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Official Events"
              value={sumBy(officialPipeline, "EVENT_COUNT").toLocaleString("en-IN")}
              icon={SparklesIcon}
              color="purple"
              loading={loading}
            />
            <StatCard
              title="Total Attendees"
              value={sumBy(officialPipeline, "TOTAL_ATTENDEES").toLocaleString("en-IN")}
              icon={UsersIcon}
              color="blue"
              loading={loading}
            />
            <StatCard
              title="Official Catering Value"
              value={formatINR(sumBy(officialPipeline, "TOTAL_VALUE"))}
              icon={BanknotesIcon}
              color="orange"
              loading={loading}
            />
            <StatCard
              title="Kiosk Bookings"
              value={sumBy(kioskUsage, "BOOKINGS_COUNT").toLocaleString("en-IN")}
              subtitle={formatINR(sumBy(kioskUsage, "TOTAL_AMOUNT"))}
              icon={ComputerDesktopIcon}
              color="emerald"
              loading={loading}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ChartCard
              title="Official Catering Pipeline"
              subtitle="Official catering requests and estimated value across approval/fulfillment stages."
              loading={loading}
              error={chartErrors.officialPipeline}
              isEmpty={officialPipeline.length === 0}
              onRetry={refresh}
            >
              <StatusDonutChart
                data={officialPipeline}
                nameKey="STATUSNAME"
                valueKey="EVENT_COUNT"
                centerLabel="Events"
                secondaryFormatter={(row) => formatINR(row.TOTAL_VALUE)}
              />
            </ChartCard>

            <ChartCard
              title="Kiosk Terminal Load & Throughput"
              subtitle="Booking count and item volume processed per active kiosk terminal."
              loading={loading}
              error={chartErrors.kioskUsage}
              isEmpty={kioskUsage.length === 0}
              onRetry={refresh}
            >
              <CategoryBarChart
                data={kioskUsage}
                xKey="DEVICENAME"
                series={[
                  { key: "BOOKINGS_COUNT", label: "Bookings", color: CHART_PALETTE[0] },
                  { key: "ITEMS_QTY", label: "Items", color: CHART_PALETTE[2] },
                ]}
              />
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
}
