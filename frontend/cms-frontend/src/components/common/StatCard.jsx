/**
 * Reusable KPI Stat Card Component
 */
export default function StatCard({
  title,
  value,
  subtitle = null,
  icon: Icon = null,
  color = 'orange', // 'orange' | 'emerald' | 'blue' | 'purple' | 'slate'
  loading = false,
}) {
  const colorMap = {
    orange: 'bg-orange-50 text-orange-600 border-orange-200',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    purple: 'bg-purple-50 text-purple-600 border-purple-200',
    slate: 'bg-slate-50 text-slate-600 border-slate-200',
  };

  const iconClasses = colorMap[color] || colorMap.orange;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
            {title}
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            {loading ? (
              <div className="h-7 w-24 bg-slate-200 rounded-lg animate-pulse" />
            ) : (
              <h3 className="text-xl font-bold text-slate-900 font-grotesk tracking-tight">
                {value}
              </h3>
            )}
          </div>
          {subtitle && (
            <p className="text-[11px] text-slate-500 mt-1 truncate">
              {subtitle}
            </p>
          )}
        </div>

        {Icon && (
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center border shrink-0 ${iconClasses}`}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
