import { useEffect, useRef, useState } from 'react'
import { localDate } from '../directoryDate'
import { PrimaryBtn } from '../../../components/ui/Buttons'
import { DateInput, DateTimeInput } from '../../../components/ui/DateInput'
import { identityService as service } from '../api/identityService'

const inputStyle = 'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 bg-white font-normal text-sm text-slate-900 focus:outline-orange-500'
const actionLabels = {
  create: 'Create', register: 'Pre-register', edit: 'Edit', deactivate: 'Deactivate', reactivate: 'Reactivate',
}
const nouns = { PRM: 'permanent employee', CNT: 'contractor', VIS: 'visitor' }

export default function PersonDialog({ kind, action, row, canteens, onSaved, onClose }) {
  const dialog = useRef(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const permanent = kind === 'PRM'
  const contractor = kind === 'CNT'
  const visitor = kind === 'VIS'
  const creating = action === 'create'
  const statusOnly = action === 'deactivate' || action === 'reactivate'
  const title = actionLabels[action] + ' ' + nouns[kind]
  const active = canteens.filter(c => Number(c.STATUSID) === 10 || c.STATUSCODE === 'ACT')
  const defaultId = active.find(c => Number(c.CANTEENID) === Number(row.DEFAULTCANTEENID))?.CANTEENID
  const update = contractor ? service.updateContractor : service.updateVisitor
  useEffect(() => { dialog.current.showModal() }, [])

  function field(name, label, options = {}) {
    const { type = 'text', ...props } = options
    const value = type.startsWith('date') ? localDate(row[name], type === 'datetime-local') : row[name] ?? ''
    if (type === 'date' || type === 'datetime-local') {
      const DateComp = type === 'datetime-local' ? DateTimeInput : DateInput
      return (
        <label className="block text-sm font-semibold text-slate-700">
          {label}{props.required && ' *'}
          <DateComp name={name} defaultValue={value} className={inputStyle} {...props} />
        </label>
      )
    }
    return (
      <label className="block text-sm font-semibold text-slate-700">
        {label}{props.required && ' *'}
        <input name={name} type={type} defaultValue={value} className={inputStyle} {...props} />
      </label>
    )
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const payload = {}
    for (const [key, value] of new FormData(event.currentTarget)) {
      const trimmed = value.trim()
      if (!trimmed) {
        if (action === 'edit' && row[key] != null && row[key] !== '' && !(key === 'DEFAULTCANTEENID' && !defaultId)) payload[key] = null
        continue
      }
      // Leave untouched dates alone so editing metadata preserves timestamp precision.
      if (action === 'edit' && ['VALIDFROM', 'VALIDUNTIL'].includes(key) &&
          trimmed === localDate(row[key], key === 'VALIDUNTIL')) continue
      payload[key] = key === 'DEFAULTCANTEENID' ? Number(trimmed) : trimmed
    }
    if (permanent) payload.EMPCODE = row.EMPLOYEECODE
    if (statusOnly) payload.STATUSCODE = action === 'deactivate' ? 'INACT' : 'ACT'
    const start = Object.hasOwn(payload,'VALIDFROM') ? payload.VALIDFROM : localDate(row.VALIDFROM)
    const end = Object.hasOwn(payload,'VALIDUNTIL') ? payload.VALIDUNTIL : localDate(row.VALIDUNTIL)
    const visit = payload.VISDATE || localDate(row.VISDATE)
    if (!statusOnly && start && end && end < start) return setError('Contract end must be on or after the start date.')
    if (payload.VALIDUNTIL && payload.VALIDUNTIL.slice(0, 10) < visit) return setError('Validity cannot end before the visit date.')
    if ((payload.KEYTYPE || payload.EXPIRESAT) && !payload.KEYVALUE) return setError('Enter the access key value or clear the optional key settings.')

    setBusy(true)
    setError('')
    try {
      let savedRecord = null
      if (permanent) savedRecord = await service.preRegister(payload)
      else if (creating) savedRecord = await (contractor ? service.createContractor : service.createVisitor)(payload)
      else savedRecord = await update(row.CUSTOMERID, payload)
      if (visitor && creating) {
        const custId = savedRecord?.CUSTOMERID
        onSaved(`${payload.VISNAME} created${custId != null ? ` (Customer ID: ${custId})` : ''} for kiosk and RFID use.`)
      } else {
        const id = row.EMPLOYEECODE || row.LOGINID || payload.LOGINID || (row.CUSTOMERID != null ? `Customer ID: ${row.CUSTOMERID}` : '')
        onSaved(id + (creating ? ' created. A password change is required at first login.'
          : permanent ? ' registered for SSO.' : statusOnly ? ' ' + action + 'd.' : ' updated.'))
      }
    } catch (err) {
      setError(err.response?.data?.MESSAGE || 'Could not save this account. Please retry.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="person-title" onCancel={e => { e.preventDefault(); if (!busy) onClose() }}
      className="m-auto w-[95vw] max-w-xl max-h-[92dvh] rounded-2xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/60">
      <form onSubmit={submit} autoComplete="off">
        <header className="bg-slate-900 px-6 py-5 text-white">
          <h2 className="font-bold text-xl" id="person-title">{title}</h2>
          {!creating && <p className="mt-1 text-sm text-slate-300">
            {row.EMPLOYEENAME || row.FULLNAME || row.VISNAME} · {row.EMPLOYEECODE || row.LOGINID || (row.CUSTOMERID != null ? `Customer ID: ${row.CUSTOMERID}` : '')}
          </p>}
        </header>
        {statusOnly ? (
          <p className="p-6 text-sm">{action === 'deactivate'
            ? (visitor
              ? 'Disable kiosk and RFID access for this visitor? Their history and wallet will be retained.'
              : 'Disable future sign-ins for this account? Its history and wallet will be retained.')
            : 'Enable this account again? Existing validity dates still apply.'}</p>
        ) : (
          <div className="p-6 space-y-4">
            {creating && contractor && <p className="rounded-lg bg-blue-50 text-sm text-blue-900 p-3">Enter a temporary password or leave it blank to use the configured default. The user must change it at first login.</p>}
            {creating && visitor && <p className="rounded-lg bg-blue-50 text-sm text-blue-900 p-3">A Customer ID is generated automatically on save. Visitors use the kiosk or an RFID pass and do not receive a login ID or password.</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              {creating && contractor && <>
                {field('LOGINID', 'Login ID (7 characters)', { required: true, pattern: '[A-Za-z0-9_\\-]{7}', maxLength: 7 })}
                {field('FULLNAME', 'Full name', { required: true, minLength: 2, maxLength: 120 })}
                {field('EMAIL', 'Email', { type: 'email', maxLength: 120 })}
                {field('MOBILENO', 'Mobile', { type: 'tel', minLength: 10, maxLength: 10, pattern: '[6-9][0-9]{9}', placeholder: '10-digit mobile' })}
                {field('PASSWORD', 'Temporary password', { type: 'password', minLength: 6, maxLength: 72, autoComplete: 'new-password', placeholder: 'Leave blank for default' })}
              </>}
              {contractor && <>
                {field('VALIDFROM', 'Contract start', { type: 'date' })}
                {field('VALIDUNTIL', 'Contract end', { type: 'date' })}
              </>}
              {creating && visitor && <>
                {field('VISNAME', 'Visitor name', { required: true, minLength: 2, maxLength: 120 })}
                {field('VISDATE', 'Visit date', { required: true, type: 'date' })}
              </>}
              {visitor && <>
                {field('VALIDUNTIL', 'Valid until (IST)', { required: true, type: 'datetime-local' })}
                {field('VISMOBILE', 'Mobile', { type: 'tel', minLength: 10, maxLength: 10, pattern: '[6-9][0-9]{9}', placeholder: '10-digit mobile' })}
                {field('VISORG', 'Organization', { maxLength: 150 })}
                {field('VISPURPOSE', 'Visit purpose', { maxLength: 255 })}
              </>}
              <label className="text-sm font-semibold text-slate-700">Default canteen{permanent && ' *'}
                <select name="DEFAULTCANTEENID" required={permanent} defaultValue={defaultId || ''} className={inputStyle}>
                  <option value="" disabled={permanent}>{row.DEFAULTCANTEENID ? (defaultId ? 'Clear default canteen' : 'Keep current canteen') : 'Select a canteen'}</option>
                  {active.map(c => <option key={c.CANTEENID} value={c.CANTEENID}>{c.CANTEENNAME} {c.CENTERNAME}</option>)}
                </select>
              </label>
            </div>
            {permanent && !active.length && <p role="alert">No active canteens available. Refresh the directory and try again.</p>}
            {(creating || permanent) && <details>
              <summary className="cursor-pointer text-sm font-semibold text-blue-800">Optional access key</summary>
              <div className="mt-3 grid sm:grid-cols-2 gap-3">
                <label className="text-sm font-semibold text-slate-700">Key type
                  <select name="KEYTYPE" defaultValue="" className={inputStyle}>
                    <option value="">Select type</option>
                    <option value="EMPCARD">Employee Card (EMPCARD)</option>
                    <option value="RFID">RFID Badge (RFID)</option>
                    <option value="QR">QR Code (QR)</option>
                    <option value="VISPASS">Visitor Pass (VISPASS)</option>
                    <option value="TEMPTOKEN">Temporary Token (TEMPTOKEN)</option>
                  </select>
                </label>
                {field('KEYVALUE', 'Key value', { maxLength: 255 })}
                {contractor && field('EXPIRESAT', 'Key expires (IST)', { type: 'datetime-local' })}
              </div>
            </details>}
          </div>
        )}
        {error && <p role="alert" className="mx-6 mb-4 text-rose-700 text-sm">{error}</p>}
        <footer className="flex justify-end gap-4 px-6 py-4 border-t border-slate-200">
          <button type="button" onClick={onClose} disabled={busy} className="text-sm font-semibold">Cancel</button>
          <PrimaryBtn type="submit" className="!w-auto" loading={busy} disabled={permanent && !active.length}>
            {action === 'edit' ? 'Save changes' : actionLabels[action]}
          </PrimaryBtn>
        </footer>
      </form>
    </dialog>
  )
}
