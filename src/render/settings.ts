/**
 * Site Settings to the practice-detail tokens ({{site:phone}} and friends) and the Dentist schema.
 * With the values the practice supplied, every token renders exactly the words of the approved v1.8.0 pages.
 */
import type { HoursDay, Settings } from './types'
import { abs, esc, ORIGIN } from './util'

const SHORT: Record<string, string> = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' }

/** 08:30 -> 8.30am, 17:00 -> 5pm, 12:00 -> 12pm */
export function clock(t: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim())
  if (!m) return String(t || '')
  let h = parseInt(m[1], 10)
  const min = m[2]
  const pm = h >= 12
  if (h === 0) h = 12
  if (h > 12) h -= 12
  return `${h}${min === '00' ? '' : '.' + min}${pm ? 'pm' : 'am'}`
}

interface Group { days: HoursDay[]; opens: string; closes: string }

/** Consecutive open days with the same times. */
export function hourGroups(hours: HoursDay[]): Group[] {
  const out: Group[] = []
  for (const d of hours || []) {
    if (!d.open) { out.push({ days: [], opens: '', closes: '' }); continue }
    const last = out[out.length - 1]
    if (last && last.days.length && last.opens === d.opens && last.closes === d.closes) last.days.push(d)
    else out.push({ days: [d], opens: d.opens, closes: d.closes })
  }
  return out.filter((g) => g.days.length)
}

function dayRange(g: Group, short: boolean): string {
  const name = (d: HoursDay) => (short ? SHORT[d.day] || d.day : d.day)
  const a = g.days[0]
  const b = g.days[g.days.length - 1]
  return g.days.length === 1 ? name(a) : g.days.length === 2 ? `${name(a)} and ${name(b)}` : `${name(a)} to ${name(b)}`
}

/** "Monday to Friday, 8.30am to 5.30pm" (groups joined with "; ") */
export function hoursSummary(hours: HoursDay[], short = false): string {
  const gs = hourGroups(hours)
  if (!gs.length) return 'By appointment'
  return gs.map((g) => `${dayRange(g, short)}, ${clock(g.opens)} to ${clock(g.closes)}`).join('; ')
}

export function hoursTimes(hours: HoursDay[]): string {
  const g = hourGroups(hours)[0]
  return g ? `${clock(g.opens)} to ${clock(g.closes)}` : ''
}

export const phoneDigits = (p: string) => String(p || '').replace(/[^\d+]/g, '')

/** 02 6249 1785 -> +61 2 6249 1785 */
export function phoneIntl(p: string): string {
  const s = String(p || '').trim()
  if (s.startsWith('+')) return s
  return '+61 ' + s.replace(/^0/, '')
}

/** Every {{site:...}} token, as HTML (text tokens escaped, address tokens escaped for attributes). */
export function siteTokens(s: Settings): Record<string, string> {
  const a = s.address
  const email = esc(s.email)
  return {
    phone: esc(s.phone),
    phoneTel: phoneDigits(s.phone),
    email,
    emailWrap: email.replace('@', '@<wbr>'),
    addressFull: esc(`${a.street}, ${a.suburb}, ${a.state} ${a.postcode}${a.landmark ? ` (${a.landmark})` : ''}`),
    address: esc(`${a.street}, ${a.suburb} ${a.state} ${a.postcode}`),
    street: esc(a.street),
    hoursSummary: esc(hoursSummary(s.hours)),
    hoursShort: esc(hoursSummary(s.hours, true)),
    hoursTimes: esc(hoursTimes(s.hours)),
    abn: esc(s.abn),
    cdbsAges: esc(s.cdbsAges),
    bookingUrl: esc(s.bookingUrl).replace(/&#x27;/g, "'"),
    mapEmbed: esc(s.mapEmbed).replace(/&#x27;/g, "'"),
    mapLink: esc(s.mapLink).replace(/&#x27;/g, "'"),
  }
}

/** Plain-text versions (for SEO wording and the schema). */
export function siteTokensPlain(s: Settings): Record<string, string> {
  const a = s.address
  return {
    phone: s.phone,
    phoneTel: phoneDigits(s.phone),
    email: s.email,
    emailWrap: s.email,
    addressFull: `${a.street}, ${a.suburb}, ${a.state} ${a.postcode}${a.landmark ? ` (${a.landmark})` : ''}`,
    address: `${a.street}, ${a.suburb} ${a.state} ${a.postcode}`,
    street: a.street,
    hoursSummary: hoursSummary(s.hours),
    hoursShort: hoursSummary(s.hours, true),
    hoursTimes: hoursTimes(s.hours),
    abn: s.abn,
    cdbsAges: s.cdbsAges,
    bookingUrl: s.bookingUrl,
    mapEmbed: s.mapEmbed,
    mapLink: s.mapLink,
  }
}

/** Friendly names for the tokens, as shown in the dashboard. */
export const TOKEN_LABELS: Record<string, string> = {
  phone: 'Phone number', phoneTel: 'Phone number', email: 'Email address', emailWrap: 'Email address',
  addressFull: 'Address', address: 'Address', street: 'Street address', hoursSummary: 'Opening hours',
  hoursShort: 'Opening hours', hoursTimes: 'Opening hours', abn: 'ABN', cdbsAges: 'CDBS ages',
  bookingUrl: 'Booking link', mapEmbed: 'Map', mapLink: 'Map link',
}

/** The Dentist JSON-LD block, keys in the order of the approved site. */
export function dentistNode(s: Settings): Record<string, unknown> {
  const byTimes = new Map<string, string[]>()
  for (const d of s.hours || []) {
    if (!d.open) continue
    const k = `${d.opens}|${d.closes}`
    byTimes.set(k, [...(byTimes.get(k) || []), d.day])
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'Dentist',
    name: s.practiceName,
    hasMap: `https://maps.google.com/?cid=${s.mapCid}`,
    url: ORIGIN + '/',
    telephone: phoneIntl(s.phone),
    email: s.email,
    image: abs(s.schemaImage),
    logo: abs(s.logo),
    address: {
      '@type': 'PostalAddress',
      streetAddress: s.address.street,
      addressLocality: s.address.suburb,
      addressRegion: s.address.state,
      postalCode: s.address.postcode,
      addressCountry: 'AU',
    },
    openingHoursSpecification: [...byTimes.entries()].map(([k, days]) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: days,
      opens: k.split('|')[0],
      closes: k.split('|')[1],
    })),
    areaServed: s.areaServed,
    isAcceptingNewPatients: !!s.acceptingNewPatients,
  }
}
