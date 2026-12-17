import { useState } from 'react'
import ResetPasswordDialog from './ResetPasswordDialog'
import { useLocation, useNavigate } from 'react-router-dom'
import { FormField } from '../../../components/ui/FormComponents'
import { PrimaryBtn } from '../../../components/ui/Buttons'
import { useAuth } from '../../../hooks/useAuth'
import { ShieldCheckIcon } from '@heroicons/react/24/outline'
import { ORG_BRANDING } from '../../../config/siteContent'

export default function LoginPage() {
  const { login, error, setError } = useAuth()
  const navigate = useNavigate()
  const { state } = useLocation()
  const [resetOpen, setResetOpen] = useState(false)

  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [localErr, setLocalErr] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setLocalErr('')
    setError('')
    setLoading(true)
    try {
      await login(loginId.trim(), password)
      const from = state?.from
      navigate(from?.pathname && from.pathname !== '/change-password' ? from : '/', { replace: true })
    } catch (err) {
      setLocalErr(err.response?.data?.MESSAGE || 'Invalid credentials. Please verify your Login ID and password.')
    } finally {
      setLoading(false)
    }
  }

  const displayError = localErr || error

  return (
    <div className="w-full max-w-md mx-auto">
      {resetOpen && <ResetPasswordDialog initialId={loginId} onClose={() => setResetOpen(false)} />}
      <div className="cms-panel-dark p-6 sm:p-8">

        {/* ── Official ISRO & HSFC Header ── */}
        <div className="text-center mb-6">
          {/* Official ISRO Logo */}
          <div className="flex justify-center mb-3">
            <img
              src={ORG_BRANDING.logoPath}
              alt={ORG_BRANDING.logoAlt}
              className="h-16 w-auto object-contain drop-shadow-sm"
            />
          </div>

          <div className="text-[0.68rem] font-bold text-slate-300 tracking-[0.14em] uppercase leading-none">
            {ORG_BRANDING.hindiOrgName}
          </div>
          <div className="text-[0.78rem] font-bold text-white tracking-wide mt-1">
            {ORG_BRANDING.englishOrgName}
          </div>

          <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-slate-800 border border-slate-700/80">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
            <span className="text-[0.68rem] font-bold text-slate-200 tracking-wider uppercase">
              {ORG_BRANDING.centreBadgeLabel}
            </span>
          </div>

          <h1 className="font-grotesk font-bold text-base text-white tracking-wider uppercase mt-3">
            {ORG_BRANDING.appName}
          </h1>
        </div>

        {/* ── Login Form ── */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <FormField
              id="loginid"
              label="LOGIN ID"
              type="text"
              value={loginId}
              onChange={setLoginId}
              placeholder="e.g. C000001, vis1 or staff1"
              autoComplete="username"
              maxLength={50}
              required
            />
            <div className="flex flex-col gap-1">
              <FormField
                id="password"
                label="PASSWORD"
                type="password"
                value={password}
                onChange={setPassword}
                placeholder="Enter your password"
                autoComplete="current-password"
                maxLength={72}
                required
              />
            </div>

            <button type="button" className="self-end text-xs font-semibold text-orange-300 hover:underline" onClick={() => setResetOpen(true)}>
              Forgot password?
            </button>
            {/* Error Notice */}
            {displayError && (
              <div className="flex items-start gap-2 p-2.5 rounded bg-red-950/40 border border-red-800/80 text-xs text-red-300">
                <span className="font-bold flex-shrink-0">✕</span>
                <span className="leading-tight">{displayError}</span>
              </div>
            )}

            <div className="pt-2">
              <PrimaryBtn type="submit" loading={loading}>
                {loading ? 'Authenticating…' : 'Sign In to Portal'}
              </PrimaryBtn>
            </div>
          </form>

        {/* ── Card Footer ── */}
        <div className="mt-6 pt-4 border-t border-slate-800/90 text-center space-y-1">
          <div className="flex items-center justify-center gap-1 text-[0.64rem] text-slate-400">
            <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>{ORG_BRANDING.authorizedNetworkNotice}</span>
          </div>
          <div className="text-[0.6rem] text-slate-400">
            {ORG_BRANDING.portalLabel}
          </div>
        </div>

      </div>
    </div>
  )
}
