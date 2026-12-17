import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../hooks/useAuth'
import { FormField } from '../../../components/ui/FormComponents'
import { PrimaryBtn } from '../../../components/ui/Buttons'

export default function ChangePasswordPage() {
  const { user, changePassword, logout } = useAuth()
  const navigate = useNavigate()
  const { state } = useLocation()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const required = user.MUSTCHANGEPWD
  const from = state?.from
  const destination = from?.pathname && !['/change-password', '/login', '/sso/callback'].includes(from.pathname) ? from : '/'

  if (user.AUTHPROV !== 'LOCAL') {
    if (!required) return <Navigate to="/" replace />
    return <button onClick={logout}>Sign out and contact your SSO administrator</button>
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    if (next.length < 6 || next.length > 72) return setError('Use 6–72 characters for your new password.')
    if (current === next) return setError('Choose a different password.')
    if (next !== confirm) return setError('The new passwords do not match.')
    setBusy(true)
    setError('')
    try {
      await changePassword(current, next)
      navigate(destination, { replace: true })
    } catch (err) {
      setError(err.response?.data?.MESSAGE || 'Could not update your password. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function cancel() {
    if (required) logout()
    navigate(required ? '/login' : destination, { replace: true })
  }

  return (
    <form className="cms-panel-dark w-full max-w-md p-7 space-y-5" onSubmit={submit}>
      <div>
        <p className="text-xs font-bold text-orange-400 mb-2">CANTEEN MITRA · {user.LOGINID}</p>
        <h1 className="text-2xl font-bold">{required ? 'Set your new password' : 'Change password'}</h1>
        <p className="text-sm text-slate-400 mt-2">{required && 'Change your temporary password to continue. '}Use 6–72 characters.</p>
      </div>
      <FormField id="current" label="Current password" autoComplete="current-password" type="password" value={current} onChange={setCurrent} maxLength={72} required />
      <FormField id="new" label="New password" autoComplete="new-password" type="password" value={next} onChange={setNext} minLength={6} maxLength={72} required />
      <FormField id="confirm" label="Confirm new password" autoComplete="new-password" type="password" value={confirm} onChange={setConfirm} minLength={6} maxLength={72} required />
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <PrimaryBtn type="submit" loading={busy}>Save password</PrimaryBtn>
      <button type="button" disabled={busy} onClick={cancel} className="block mx-auto text-sm text-slate-300">{required ? 'Sign out' : 'Cancel'}</button>
    </form>
  )
}
