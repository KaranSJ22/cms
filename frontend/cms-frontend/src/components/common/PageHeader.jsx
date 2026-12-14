import { isValidElement, useEffect } from 'react';
import { getPageHeaderContent, ORG_BRANDING } from '../../config/siteContent';

/**
 * PageHeader — Unified Hero Banner component for ISRO-HSFC Canteen Mitra.
 *
 * Reads static `title`, `subtitle`, `badge`, `badgeVariant`, and `tabTitle`
 * defaults from `src/config/siteContent.js` when `pageKey` is provided,
 * and styles itself via `.cms-page-header*` rules in `src/index.css`.
 */

const BADGE_VARIANTS = {
  orange: 'cms-badge-orange',
  blue: 'cms-badge-blue',
  emerald: 'cms-badge-emerald',
  slate: 'cms-badge-slate',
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
  pageKey = null,
  title,
  subtitle,
  badge,
  badgeVariant,
  badgeExtra,
  icon,
  actions,
  children,
  variant = 'dark',
  rounded = '2xl',
  glow = true,
  className = '',
}) {
  const preset = getPageHeaderContent(pageKey);
  const resolvedTitle = title ?? preset.title ?? '';
  const resolvedSubtitle = subtitle ?? preset.subtitle ?? '';
  const resolvedBadge = badge ?? preset.badge ?? '';
  const resolvedBadgeVariant = badgeVariant ?? preset.badgeVariant ?? 'orange';
  const resolvedTabTitle = preset.tabTitle ?? (typeof resolvedTitle === 'string' ? resolvedTitle : '');

  useEffect(() => {
    if (resolvedTabTitle) {
      document.title = `${resolvedTabTitle} | ${ORG_BRANDING.appName}`;
    }
  }, [resolvedTabTitle]);

  const roundedClass = ROUNDED_CLASSES[rounded] || 'rounded-2xl';
  const badgeColorClass = BADGE_VARIANTS[resolvedBadgeVariant] || BADGE_VARIANTS.orange;

  if (variant === 'light') {
    return (
      <header
        className={`cms-page-header-light ${roundedClass} ${className}`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {icon && (
              <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center shrink-0 mt-0.5">
                {renderHeaderIcon(icon, 'w-5 h-5 text-orange-600')}
              </div>
            )}
            <div>
              {(resolvedBadge || badgeExtra) && (
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  {resolvedBadge && (
                    <span className={`cms-badge ${badgeColorClass}`}>
                      {resolvedBadge}
                    </span>
                  )}
                  {badgeExtra}
                </div>
              )}
              <h1 className="cms-page-title-light">
                {resolvedTitle}
              </h1>
              {resolvedSubtitle && (
                <p className="cms-page-subtitle-light">
                  {resolvedSubtitle}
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
      className={`cms-page-header ${roundedClass} ${className}`}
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
          {(resolvedBadge || badgeExtra) && (
            <div className="flex items-center gap-2 flex-wrap mb-2">
              {resolvedBadge && (
                <span className={`cms-badge ${badgeColorClass}`}>
                  {resolvedBadge}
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
            <h1 className="cms-page-title">
              {resolvedTitle}
            </h1>
          </div>

          {/* ── Subtitle ── */}
          {resolvedSubtitle && (
            <p className="cms-page-subtitle">
              {resolvedSubtitle}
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

