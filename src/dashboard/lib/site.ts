/** The practice this dashboard belongs to. */
import { ORIGIN } from '../../render/util'

export const SITE = {
  name: 'Lyneham Dental Care',
  domain: ORIGIN,
  host: new URL(ORIGIN).host,
  timeZone: 'Australia/Sydney',
}

export const hasDatabase = () => Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL)

export const fmtWhen = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-AU', { timeZone: SITE.timeZone, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'never'
export const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso.length === 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('en-AU', { timeZone: SITE.timeZone, day: 'numeric', month: 'short', year: 'numeric' }) : ''
