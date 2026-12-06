import { ChartBarSquareIcon, ExclamationTriangleIcon, ArrowPathIcon } from "@heroicons/react/24/outline";

/**
 * Reusable container card for analytics charts with loading, error, and empty states.
 */
export default function ChartCard({
  title,
  subtitle,
  headerAction = null,
  loading = false,
  error = null,
  isEmpty = false,
  onRetry = null,
  className = "",
  children,
}) {
  return (
    <section
      className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col ${className}`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold font-grotesk text-slate-900 tracking-tight truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>

      <div className="flex-1 min-h-[280px] flex flex-col justify-center">
        {loading ? (
          <div className="h-[280px] w-full rounded-xl bg-slate-100 animate-pulse flex items-center justify-center">
            <span className="text-xs font-medium text-slate-400">Loading chart data…</span>
          </div>
        ) : error ? (
          <div className="h-[280px] rounded-xl border border-red-200 bg-red-50/60 p-4 flex flex-col items-center justify-center text-center gap-2">
            <ExclamationTriangleIcon className="w-7 h-7 text-red-500" />
            <p className="text-xs font-semibold text-red-700 max-w-xs">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
              >
                <ArrowPathIcon className="w-3.5 h-3.5" />
                Retry
              </button>
            )}
          </div>
        ) : isEmpty ? (
          <div className="h-[280px] rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 flex flex-col items-center justify-center text-center gap-1.5">
            <ChartBarSquareIcon className="w-8 h-8 text-slate-300" />
            <p className="text-xs font-semibold text-slate-600">No data available</p>
            <p className="text-[11px] text-slate-400 max-w-xs">
              Try widening the date range or selecting a different canteen facility.
            </p>
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
