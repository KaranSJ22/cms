import { useEffect, useRef, useState } from 'react'
import { requestPasswordReset } from '../api/authApi'
import { FormField } from '../../../components/ui/FormComponents'
import { PrimaryBtn } from '../../../components/ui/Buttons'
import { config } from '../../../config/app.config'

export default function ResetPasswordDialog({ initialId, onClose }) {
  const dialog = useRef(null)
  const [loginId, setLoginId] = useState(initialId)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { dialog.current.showModal() }, [])

  async function request(event) {
    event.preventDefault()
    if (!loginId.trim() || busy) return
    setBusy(true)
    setMessage('')
    try {
      await requestPasswordReset(loginId.trim())
      setMessage('Contact the CMS administrator to confirm your recovery options.')
    } catch (err) {
      setMessage(err.response?.status === 501
        ? 'Password reset is currently unavailable. Contact your CMS administrator.'
        : 'Could not request a reset. Please try again later.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} onCancel={onClose} aria-labelledby="reset-title" className="m-auto w-full max-w-sm rounded-2xl bg-slate-900 text-white backdrop:bg-slate-950/80">
      <form onSubmit={request} className="space-y-5 p-6">
        <h2 id="reset-title" className="text-xl font-bold">Reset local password</h2>
        <p className="text-sm text-slate-300">Permanent employees should use their organizational SSO recovery service.
          {config.SSO_PORTAL_URL && !config.IS_LOCAL_SSO && <a className="block text-orange-300" href={config.SSO_PORTAL_URL}>Open SSO portal</a>}
        </p>
        <FormField id="reset-login" label="Login ID" value={loginId} onChange={setLoginId} minLength={3} maxLength={50} required />
        {message && <p role="status" className="text-sm text-amber-200">{message}</p>}
        <PrimaryBtn type="submit" loading={busy}>Request reset</PrimaryBtn>
        <button type="button" className="w-full text-sm" onClick={onClose}>Back to login</button>
      </form>
    </dialog>
  )
}
