import { isValidElement } from 'react';

/**
 * PageHeader — Unified Hero Banner component for ISRO-HSFC Canteen Mitra.
 *
 * Provides a standardized visual structure for the top section of each page:
 * - Rounded corners (default: rounded-2xl)
 * - Deep Space Blue background (#0F172A) with cosmic atmospheric glow
 * - Category badge pill and dynamic context tag (e.g. active canteen facility)
 * - Grotesk typography for page title and descriptive subtitle
 * - Responsive action slot for buttons, date pickers, or shortcuts
 * - Optional bottom slot (children) for tabs or search filters
 * - Print-optimized stylesheet overrides
 */

const BADGE_VARIANTS = {
  orange: 'bg-orange-500 text-slate-950',
  blue: 'bg-blue-600 text-white',
  emerald: 'bg-emerald-500 text-slate-950',
  slate: 'bg-slate-800 text-slate-300 border border-slate-700',
};

const ROUNDED_CLASSES = {
  none: 'rounded-none',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
  '3xl': 'rounded-3xl',
};

function renderHeaderIcon(icon, defaultClass) {
  if (!icon) return null;
  if (isValidElement(icon)) {
    return icon;
  }
  const IconComponent = icon;
  return <IconComponent className={defaultClass} />;
}

export default function PageHeader({
  title,
  subtitle,
  badge,
  badgeVariant = 'orange',
  badgeExtra,
  icon,
  actions,
  children,
  variant = 'dark',
  rounded = '2xl',
  glow = true,
  className = '',
}) {
  const roundedClass = ROUNDED_CLASSES[rounded] || 'rounded-2xl';

  if (variant === 'light') {
    return (
      <header
        className={`bg-white border-b border-slate-200 px-6 lg:px-8 py-5 shadow-xs ${roundedClass} ${className} print:bg-white print:border-b print:shadow-none`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {icon && (
              <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center shrink-0 mt-0.5">
                {renderHeaderIcon(icon, 'w-5 h-5 text-orange-600')}
              </div>
            )}
            <div>
              {badge && (
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold font-grotesk tracking-wide ${
                      BADGE_VARIANTS[badgeVariant] || BADGE_VARIANTS.orange
                    }`}
                  >
                    {badge}
                  </span>
                  {badgeExtra}
                </div>
              )}
              <h1 className="text-xl sm:text-2xl font-bold font-grotesk text-slate-900 tracking-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="text-slate-500 text-xs sm:text-sm mt-1 max-w-xl">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {actions}
            </div>
          )}
        </div>
        {children && <div className="mt-4 pt-4 border-t border-slate-100">{children}</div>}
      </header>
    );
  }

  // Default Space Blue Hero Banner (#0F172A)
  return (
    <header
      className={`bg-[#0F172A] border border-slate-800 ${roundedClass} p-6 md:p-8 shadow-xl text-white relative overflow-hidden ${className} print:bg-white print:text-slate-900 print:border-b print:shadow-none print:p-4`}
    >
      {/* ── Ambient Cosmic Atmosphere Glow ── */}
      {glow && (
        <>
          <div
            className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl pointer-events-none print:hidden"
            aria-hidden="true"
          />
          <div
            className="absolute bottom-0 right-32 -mb-16 w-48 h-48 rounded-full bg-orange-500/10 blur-3xl pointer-events-none print:hidden"
            aria-hidden="true"
          />
        </>
      )}

      <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          {/* ── Badge / Metadata Bar ── */}
          {(badge || badgeExtra) && (
            <div className="flex items-center gap-2 flex-wrap mb-2">
              {badge && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold font-grotesk tracking-wide uppercase ${
                    BADGE_VARIANTS[badgeVariant] || BADGE_VARIANTS.orange
                  }`}
                >
                  {badge}
                </span>
              )}
              {badgeExtra}
            </div>
          )}

          {/* ── Title & Icon ── */}
          <div className="flex items-center gap-3">
            {icon && (
              <div className="w-10 h-10 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-center shrink-0">
                {renderHeaderIcon(icon, 'w-5 h-5 text-orange-400')}
              </div>
            )}
            <h1 className="text-2xl md:text-3xl font-black font-grotesk tracking-tight text-white print:text-slate-900">
              {title}
            </h1>
          </div>

          {/* ── Subtitle ── */}
          {subtitle && (
            <p className="text-xs md:text-sm text-slate-400 mt-1.5 max-w-2xl leading-relaxed print:text-slate-600">
              {subtitle}
            </p>
          )}
        </div>

        {/* ── Right Action Controls ── */}
        {actions && (
          <div className="flex items-center gap-2 flex-wrap shrink-0 pt-2 md:pt-0 print:hidden">
            {actions}
          </div>
        )}
      </div>

      {/* ── Optional Children / Toolbar Slot ── */}
      {children && (
        <div className="relative z-10 mt-6 pt-4 border-t border-slate-800/80 print:border-slate-200">
          {children}
        </div>
      )}
    </header>
  );
}

