// Sybase supplies both local datetimes and serialized ISO timestamps.
export function localDate(value, withTime = false) {
  if (!value) return ''
  let text = String(value)
  if (/Z$|[+-]\d\d:\d\d$/.test(text)) {
    const date = new Date(text)
    if (Number.isNaN(date.valueOf())) return ''
    text = new Date(date.valueOf() + 330 * 60000).toISOString()
  }
  return text.replace(' ', 'T').slice(0, withTime ? 16 : 10)
}
