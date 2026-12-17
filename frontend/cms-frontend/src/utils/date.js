/**
 * Date formatting utilities (display normalized to DD/MM/YYYY in IST).
 */

function parsePlainDateParts(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00:00(?:\.000)?$| 00:00:00(?:\.000)?$)/.exec(trimmed)
  if (!match) return null
  return { year: match[1], month: match[2], day: match[3] }
}

/** Format ISO date/timestamp or Date → "14/08/2026" (DD/MM/YYYY in IST) */
export function formatDate(value) {
  if (!value) return '—'
  const plain = parsePlainDateParts(value)
  if (plain) return `${plain.day}/${plain.month}/${plain.year}`
  const raw = typeof value === 'string' ? value.trim() : value
  const d = raw instanceof Date ? raw : new Date(typeof raw === 'string' && !raw.includes('T') ? raw.replace(' ', 'T') : raw)
  if (Number.isNaN(d.getTime())) return String(value)
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(d)
}

/** Format ISO date/timestamp → "14/08/2026" (DD/MM/YYYY in IST) */
export function formatFullDate(value) {
  return formatDate(value)
}

/** Returns today's ISO date string in IST → "2026-08-16" */
export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
}

/** Check if an ISO date is a Sunday */
export function isSunday(iso) {
  return new Date(iso + 'T00:00:00').getDay() === 0
}

/** Check if an ISO date is a Saturday */
export function isSaturday(iso) {
  return new Date(iso + 'T00:00:00').getDay() === 6
}

/** Generate next N working days starting from tomorrow in IST */
export function nextWorkingDays(n) {
  const dates = []
  const [y, m, d] = today().split('-').map(Number)
  const base = new Date(y, m - 1, d)
  base.setDate(base.getDate() + 1)
  let added = 0
  while (added < n) {
    const year = base.getFullYear()
    const month = String(base.getMonth() + 1).padStart(2, '0')
    const day = String(base.getDate()).padStart(2, '0')
    const iso = `${year}-${month}-${day}`
    if (base.getDay() !== 0) { // skip Sundays only
      dates.push(iso)
      added++
    }
    base.setDate(base.getDate() + 1)
  }
  return dates
}

/**
 * Returns Monday ISO date string for given week offset or date string
 * @param {number|string} offsetOrDateStr - week offset (number, 0 = current) or 'YYYY-MM-DD'
 * @returns {string} 'YYYY-MM-DD'
 */
export function getMonday(offsetOrDateStr = 0) {
  if (typeof offsetOrDateStr === 'string') {
    if (!offsetOrDateStr) return ''
    const [y, m, dayNum] = offsetOrDateStr.split('-').map(Number)
    const dt = new Date(Date.UTC(y, m - 1, dayNum))
    const day = dt.getUTCDay()
    const diff = day === 0 ? -6 : 1 - day
    dt.setUTCDate(dt.getUTCDate() + diff)
    return dt.toISOString().slice(0, 10)
  }
  const d = new Date()
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1) + offsetOrDateStr * 7
  const monday = new Date(d.setDate(diff))
  monday.setHours(0, 0, 0, 0)
  return formatDateISO(monday)
}

/**
 * Returns a Date object representing Monday for a given week offset (0 = current week)
 * @param {number} offsetWeeks
 * @returns {Date}
 */
export function getMondayDate(offsetWeeks = 0) {
  const d = new Date()
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1) + offsetWeeks * 7
  const monday = new Date(d.setDate(diff))
  monday.setHours(0, 0, 0, 0)
  return monday
}

/** Format Date object to 'YYYY-MM-DD' */
export function formatDateISO(d) {
  if (!d) return ''
  const dateObj = typeof d === 'string' ? new Date(d) : d
  const year = dateObj.getFullYear()
  const month = String(dateObj.getMonth() + 1).padStart(2, '0')
  const day = String(dateObj.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Add N days to 'YYYY-MM-DD' string */
export function addDays(dateStr, d) {
  if (!dateStr) return ''
  const [y, m, dayNum] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, dayNum + d))
  return dt.toISOString().slice(0, 10)
}

/** Format ISO datetime or Date to DD/MM/YYYY (IST) */
export function formatEventDate(dt) {
  return formatDate(dt)
}

/** Format ISO datetime or Date to "DD/MM/YYYY, HH:mm" (24h, IST) */
export function formatDateTime(dt, { withSeconds = false, hour12 = false } = {}) {
  if (!dt) return '—'
  const raw = typeof dt === 'string' ? dt.trim() : dt
  const d = raw instanceof Date ? raw : new Date(typeof raw === 'string' && !raw.includes('T') ? raw.replace(' ', 'T') : raw)
  if (Number.isNaN(d.getTime())) return String(dt)
  const datePart = formatDate(d)
  const timePart = d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    hour12,
    timeZone: 'Asia/Kolkata',
  })
  return `${datePart}, ${timePart}`
}

/** Check whether numeric year/month/day form a real calendar date */
export function isValidCalendarDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false
  const dt = new Date(Date.UTC(year, month - 1, day))
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day
}

/** Convert ISO date ('YYYY-MM-DD' or 'YYYY-MM-DDTHH:mm...') -> 'DD/MM/YYYY' for date inputs */
export function isoToDisplayDate(iso) {
  if (!iso) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso).trim())
  if (!match) return ''
  return `${match[3]}/${match[2]}/${match[1]}`
}

/** Parse 'DD/MM/YYYY' display input -> 'YYYY-MM-DD' (or null if invalid/incomplete) */
export function displayToIsoDate(display) {
  if (!display) return ''
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(display).trim())
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  if (!isValidCalendarDate(year, month, day)) return null
  return `${match[3]}-${match[2]}-${match[1]}`
}

/** Convert ISO datetime ('YYYY-MM-DDTHH:mm') -> 'DD/MM/YYYY HH:mm' for datetime inputs */
export function isoToDisplayDateTime(iso) {
  if (!iso) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(iso).trim())
  if (!match) return isoToDisplayDate(iso)
  return `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}`
}

/** Parse 'DD/MM/YYYY HH:mm' display input -> 'YYYY-MM-DDTHH:mm' (or null if invalid/incomplete) */
export function displayToIsoDateTime(display) {
  if (!display) return ''
  const match = /^(\d{2})\/(\d{2})\/(\d{4})[ T](\d{2}):(\d{2})$/.exec(String(display).trim())
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  if (!isValidCalendarDate(year, month, day) || hour > 23 || minute > 59) return null
  return `${match[3]}-${match[2]}-${match[1]}T${match[4]}:${match[5]}`
}

/** Format ISO datetime or string to HH:MM (24h, IST) */
export function formatEventTime(dt) {
  if (!dt) return '—'
  const raw = typeof dt === 'string' ? dt.trim() : dt
  const d = raw instanceof Date ? raw : new Date(typeof raw === 'string' && !raw.includes('T') ? raw.replace(' ', 'T') : raw)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  })
}
