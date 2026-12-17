import { useCallback, useState } from 'react'
import { identityService as service } from '../api/identityService'
import { useFetchData } from '../hooks/useIdentity'
import { PrimaryBtn } from '../../../components/ui/Buttons'
import { localDate } from '../directoryDate'
import { formatDate } from '../../../utils/date'
import PersonDialog from './PersonDialog'

const control = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800'
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const date = value => {
  const iso = localDate(value)
  return iso ? formatDate(iso) : '—'
}

export default function PeopleDirectory({ kind, canteens, onChanged, refreshCanteens }) {
  const permanent = kind === 'PRM'
  const contractor = kind === 'CNT'
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [canteenId, setCanteenId] = useState('')
  const [dialog, setDialog] = useState(null)
  const [message, setMessage] = useState('')
  const load = useCallback(() => {
    if (permanent) return service.searchEmployees(query)
    const filters = { status: status || undefined }
    return contractor
      ? service.listContractors({ ...filters, canteenId: canteenId || undefined })
      : service.listVisitors(filters)
  }, [permanent, contractor, query, status, canteenId])

  const { data, loading, error, refetch } = useFetchData(load)
  const term = search.trim().toLowerCase()
  const rows = permanent ? data : data.filter(row =>
    [row.CUSTOMERID, row.FULLNAME, row.LOGINID, row.VISNAME, row.VISORG, row.VENDORNAME, row.CONTCODE,
      row.EMAIL, row.VISMOBILE, row.MOBILENO].some(v => v && String(v).toLowerCase().includes(term))
  )

  function open(action, row = {}) {
    setMessage('')
    setDialog({ action, row })
  }

  function saved(notice) {
    setDialog(null)
    setMessage(notice)
    refetch()
    onChanged()
  }

  function submit(event) {
    event.preventDefault()
    refreshCanteens()
    if (permanent && search.trim() !== query) setQuery(search.trim())
    else refetch()
  }

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-8 text-slate-800">
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <form onSubmit={submit} className="flex flex-wrap gap-3 p-4 items-center border-b border-slate-200">
          <input type="search" aria-label="Search directory" maxLength={100} value={search}
            onChange={e => setSearch(e.target.value)} className={control + ' flex-1 min-w-48'}
            placeholder={permanent ? 'Search HR by code, name or email' : contractor ? 'Filter by login, name, contact or organization' : 'Filter by customer ID, name, mobile or organization'} />
          {!permanent && (
            <select aria-label="Account status" value={status} onChange={e => setStatus(e.target.value)} className={control}>
              <option value="">All statuses</option>
              <option value="ACT">Active</option>
              <option value="INACT">Disabled</option>
            </select>
          )}
          {contractor && (
            <select aria-label="Filter by canteen" className={control} value={canteenId} onChange={e => setCanteenId(e.target.value)}>
              <option value="">All canteens</option>
              {canteens.map(c => <option key={c.CANTEENID} value={c.CANTEENID}>{c.CANTEENNAME}</option>)}
            </select>
          )}
          <button type="submit" disabled={loading} className="px-4 py-2 text-sm font-semibold bg-slate-800 text-white rounded-lg">
            {permanent ? 'Search HR' : 'Refresh'}
          </button>
          {!permanent && <PrimaryBtn className="!w-auto" onClick={() => open('create')}>
            {contractor ? 'Add contractor' : 'Add visitor'}
          </PrimaryBtn>}
        </form>
        {message && <p role="status" className="bg-emerald-50 p-4 text-sm text-emerald-800">{message}</p>}
        {error ? <p role="alert" className="p-5 text-rose-700">{error}</p> :
          loading ? <p className="p-5" role="status">Loading directory…</p> :
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="px-4 py-3 text-left text-xs text-slate-500">
                {rows.length} {rows.length === 1 ? 'record' : 'records'}{permanent && ' · HR search returns up to 50 matches'}
              </caption>
              <thead className="bg-slate-50 text-xs text-slate-600">
                <tr>
                  {['Name and ID', permanent ? 'HR details' : contractor ? 'Vendor and contract' : 'Visit details',
                    'Default canteen', 'Status', ...(!permanent ? ['Wallet'] : []), 'Actions'].map(label =>
                    <th key={label} scope="col" className="px-4 py-3 whitespace-nowrap">{label}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(row => {
                  const registered = Number(row.ISREGISTERED) === 1
                  const active = permanent ? registered : Number(row.STATUSID) === 10
                  const canteen = row.CANTEENNAME || canteens.find(c => Number(c.CANTEENID) === Number(row.DEFAULTCANTEENID))?.CANTEENNAME
                  return (
                    <tr key={row.EMPLOYEECODE || row.CUSTOMERID} className="hover:bg-slate-50 [&>td]:p-4">
                      <td>
                        <strong>{row.EMPLOYEENAME || row.FULLNAME || row.VISNAME}</strong>
                        <div className="text-xs text-slate-500">{row.EMPLOYEECODE || row.CONTCODE || row.LOGINID || (row.CUSTOMERID != null ? `Customer ID: ${row.CUSTOMERID}` : '')}</div>
                        <div className="text-xs text-slate-500">{row.EMAILIDOFFC || row.EMAIL}</div>
                        <div className="text-xs text-slate-500">{row.MOBILENO || row.VISMOBILE}</div>
                      </td>
                      <td>
                        {row.DIVNFULLNAME || row.VENDORNAME || row.VISORG || '—'}
                        <div className="text-xs text-slate-500">{permanent
                          ? [row.DESGFULLNAME, row.GRADECODE].filter(Boolean).join(' · ')
                          : contractor ? date(row.CONTSTART) + ' – ' + date(row.CONTEND)
                            : date(row.VISDATE) + ' – ' + date(row.VALIDUNTIL)}</div>
                        {!permanent && !contractor && <div className="text-xs break-words max-w-56">{row.VISPURPOSE}</div>}
                      </td>
                      <td>{canteen || '—'}</td>
                      <td>
                        <span className={'text-xs rounded-full px-2 py-1 font-semibold ' + (active ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800')}>
                          {permanent ? (registered ? 'Registered' : 'Unregistered') : (active ? 'Active' : 'Disabled')}
                        </span>
                        {!permanent && Number(row.MUSTCHANGEPWD) === 1 && <div className="mt-2 text-xs text-slate-500">Password change required</div>}
                      </td>
                      {!permanent && <td className="tabular-nums">{row.WALLETBALANCE == null ? '—' : money.format(row.WALLETBALANCE)}</td>}
                      <td className="whitespace-nowrap text-xs font-semibold">
                        {permanent ? <button disabled={registered} onClick={() => open('register', row)}
                          className="text-blue-700 disabled:text-slate-400">Pre-register</button> :
                          <>
                            <button className="text-blue-700 mr-4" onClick={() => open('edit', row)}>Edit</button>
                            <button className={active ? 'text-rose-700' : 'text-emerald-700'}
                              onClick={() => open(active ? 'deactivate' : 'reactivate', row)}>
                              {active ? 'Deactivate' : 'Reactivate'}
                            </button>
                          </>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!rows.length && <p className="text-sm p-6 text-center text-slate-500">No matching records.</p>}
          </div>}
      </div>
      {dialog && <PersonDialog {...dialog} kind={kind} canteens={canteens} onClose={() => setDialog(null)} onSaved={saved} />}
    </section>
  )
}
