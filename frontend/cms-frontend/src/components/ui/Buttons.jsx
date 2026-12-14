import { Spinner } from '../icons/Icons'

/** Primary Saffron CTA button — styles defined in `.cms-btn-primary` in `src/index.css` */
export function PrimaryBtn({ children, onClick, type = 'button', loading = false, disabled = false, className = '' }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={loading || disabled}
      className={`cms-btn-primary w-full ${className}`}
    >
      {loading ? <><Spinner color="#090d16" />{children}</> : children}
    </button>
  )
}

/** Ghost/outline button for secondary actions */
export function GhostBtn({ children, onClick, type = 'button', disabled = false, className = '' }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`cms-btn-ghost ${className}`}
    >
      {children}
    </button>
  )
}

/** Dark ghost button for use on deep space blue bars */
export function NavGhostBtn({ children, onClick, type = 'button' }) {
  return (
    <button
      type={type}
      onClick={onClick}
      className="cms-btn-nav-ghost"
    >
      {children}
    </button>
  )
}

/** Small danger-red action button */
export function DangerBtn({ children, onClick, disabled = false, loading = false, className = '' }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      className={`cms-btn-danger ${className}`}
    >
      {loading ? <Spinner color="#ffffff" /> : null}
      {children}
    </button>
  )
}

/** Small green action button */
export function SuccessBtn({ children, onClick, disabled = false, loading = false, className = '' }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      className={`cms-btn-success ${className}`}
    >
      {loading ? <Spinner color="#ffffff" /> : null}
      {children}
    </button>
  )
}
