import { CalendarDaysIcon, BuildingOffice2Icon, ExclamationCircleIcon } from "@heroicons/react/24/outline";
import { DATE_PRESETS } from "../utils/chartHelpers";

/**
 * Shared analytics filter toolbar: date presets, date range pickers, and canteen selector.
 */
export default function AnalyticsFilterBar({
  preset,
  onSelectPreset,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  canteenId,
  onCanteenChange,
  canteens = [],
  dateRangeError = null,
}) {
  return (
    <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 space-y-3 print:hidden">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        {/* Quick Date Presets */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            Quick Window
          </label>
          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {DATE_PRESETS.map((item) => {
              const active = preset === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectPreset(item.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold font-grotesk transition-all cursor-pointer ${
                    active
                      ? "bg-[#0F172A] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Date Inputs & Canteen Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 lg:max-w-2xl">
          <div>
            <label htmlFor="analytics-start-date" className="block text-xs font-semibold text-slate-600 mb-1">
              From Date
            </label>
            <div className="relative">
              <input
                id="analytics-start-date"
                type="date"
                value={startDate}
                onChange={(e) => onStartDateChange(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl pl-8 pr-3 py-2 focus:ring-2 focus:ring-orange-500 focus:outline-none font-medium"
              />
              <CalendarDaysIcon className="w-4 h-4 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
            </div>
          </div>

          <div>
            <label htmlFor="analytics-end-date" className="block text-xs font-semibold text-slate-600 mb-1">
              To Date
            </label>
            <div className="relative">
              <input
                id="analytics-end-date"
                type="date"
                value={endDate}
                onChange={(e) => onEndDateChange(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl pl-8 pr-3 py-2 focus:ring-2 focus:ring-orange-500 focus:outline-none font-medium"
              />
              <CalendarDaysIcon className="w-4 h-4 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
            </div>
          </div>

          <div>
            <label htmlFor="analytics-canteen" className="block text-xs font-semibold text-slate-600 mb-1">
              Canteen Facility
            </label>
            <div className="relative">
              <select
                id="analytics-canteen"
                value={canteenId}
                onChange={(e) => onCanteenChange(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-xl pl-8 pr-3 py-2 focus:ring-2 focus:ring-orange-500 focus:outline-none font-medium cursor-pointer"
              >
                <option value="">All Campus Canteens</option>
                {canteens.map((c) => (
                  <option key={c.CANTEENID} value={c.CANTEENID}>
                    {c.CANTEENNAME} ({c.CANTEENCODE})
                  </option>
                ))}
              </select>
              <BuildingOffice2Icon className="w-4 h-4 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {dateRangeError && (
        <div className="flex items-center gap-2 text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          <ExclamationCircleIcon className="w-4 h-4 shrink-0" />
          <span>{dateRangeError}</span>
        </div>
      )}
    </div>
  );
}
