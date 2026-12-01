/** Small helpers shared by the renderer, the dashboard and the build scripts. */

export const ORIGIN = 'https://lynehamdentalcare.com.au'

/** Same output as Python's html.escape(s, quote=True), which produced the original site. */
export function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

/** A URL or path made safe inside a double-quoted attribute. */
export function attr(s: string): string {
  return String(s ?? '').replace(/&(?!(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '%3C').replace(/>/g, '%3E')
}

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®',
  trade: '™', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
  ndash: '\u2013', mdash: '\u2014', hellip: '…', middot: '·', deg: '°',
  times: '×', laquo: '«', raquo: '»', eacute: 'é', bull: '•',
}

export function unescapeHtml(s: string): string {
  return String(s ?? '').replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : m
    }
    return NAMED[e] ?? m
  })
}

/** Visible text of a fragment of markup, the way the v1.8.0 scripts read it: tags out, spaces collapsed, entities decoded. */
export function plainText(s: string): string {
  return unescapeHtml(String(s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')).trim()
}

/** JSON as Python's json.dumps(obj, indent=1, ensure_ascii=False) writes it (the format of every JSON-LD block). */
export function pyJson1(obj: unknown): string {
  return JSON.stringify(obj, null, 1)
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December']

/** 2026-12-01 -> 1 December 2026 */
export function auDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${parseInt(d, 10)} ${MONTHS[parseInt(m, 10) - 1]} ${y}`
}

/** Today's date in Canberra, as YYYY-MM-DD. */
export function todayCanberra(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function slugify(s: string): string {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90)
    .replace(/-+$/g, '')
}

export function abs(p: string): string {
  if (!p) return ''
  return /^https?:\/\//i.test(p) ? p : ORIGIN + (p.startsWith('/') ? p : '/' + p)
}
