/**
 * Save Site Settings. Practice staff (editors) can change the practice details, hours, links and the default
 * share image; the GYA-only parts (map embed, Tag Manager, hiding the whole site from Google, Google business
 * details, enquiry recipients and copies) are kept as they were unless an admin sends them.
 */
import { json, sameOrigin, signedIn } from '@/dashboard/lib/routeAuth'
import { repoContent } from '@/dashboard/lib/content'
import { cleanHref, cleanText } from '@/cms/sanitize'
import { validEmail } from '@/lib/recipients'
import type { HoursDay, Settings } from '@/render/types'

export const dynamic = 'force-dynamic'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const t = (v: unknown, fallback: string, max = 300) => (typeof v === 'string' ? cleanText(v).replace(/\s+/g, ' ').trim().slice(0, max) : fallback)
const time = (v: unknown, fallback: string) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fallback)
const url = (v: unknown, fallback: string) => (typeof v === 'string' ? (/^https:\/\//i.test(v.trim()) ? cleanHref(v) : v.trim() === '' ? '' : fallback) : fallback)

export async function PATCH(req: Request) {
  if (!sameOrigin(req)) return json(403, { error: 'Not allowed.' })
  const auth = await signedIn(req)
  if (auth instanceof Response) return auth
  const { payload, user } = auth
  const admin = user.role === 'admin'
  let body: { settings?: Partial<Settings>; enquiryRecipients?: string; enquiryCc?: string } = {}
  try { body = await req.json() } catch { return json(400, { error: 'That did not arrive properly. Please try again.' }) }
  const g = (await payload.findGlobal({ slug: 'site-settings', overrideAccess: true, depth: 0 })) as Record<string, any>
  const prev: Settings = g?.model ? JSON.parse(g.model) : repoContent().settings
  const n = (body.settings || {}) as Partial<Settings>
  const errors: string[] = []

  const phone = t(n.phone, prev.phone, 40)
  if (phone.replace(/\D/g, '').length < 8) errors.push('Please check the phone number.')
  const email = t(n.email, prev.email, 160)
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push('Please check the email address.')
  const a = (n.address || {}) as Partial<Settings['address']>
  const hours: HoursDay[] = DAYS.map((day) => {
    const p = prev.hours.find((h) => h.day === day) || { day, open: false, opens: '', closes: '' }
    const x = (Array.isArray(n.hours) ? n.hours.find((h) => h?.day === day) : null) || p
    const open = typeof x.open === 'boolean' ? x.open : p.open
    return { day, open, opens: open ? time(x.opens, p.opens || '08:30') : '', closes: open ? time(x.closes, p.closes || '17:30') : '' }
  })
  for (const h of hours) if (h.open && h.opens >= h.closes) errors.push(`${h.day}: the closing time must be after the opening time.`)
  const bookingUrl = url(n.bookingUrl, prev.bookingUrl)
  if (!bookingUrl) errors.push('The booking link must be a full https:// address.')
  if (errors.length) return json(400, { error: errors.join(' ') })

  const settings: Settings = {
    ...prev,
    practiceName: t(n.practiceName, prev.practiceName, 120) || prev.practiceName,
    phone,
    email,
    address: {
      street: t(a.street, prev.address.street, 120) || prev.address.street,
      suburb: t(a.suburb, prev.address.suburb, 60) || prev.address.suburb,
      state: t(a.state, prev.address.state, 10) || prev.address.state,
      postcode: t(a.postcode, prev.address.postcode, 10) || prev.address.postcode,
      landmark: t(a.landmark, prev.address.landmark, 120),
    },
    hours,
    abn: t(n.abn, prev.abn, 20),
    cdbsAges: t(n.cdbsAges, prev.cdbsAges, 30) || prev.cdbsAges,
    bookingUrl,
    mapLink: url(n.mapLink, prev.mapLink) || prev.mapLink,
    seoDefaults: {
      ...prev.seoDefaults,
      ...(typeof n.seoDefaults?.ogImage === 'string' && cleanHref(n.seoDefaults.ogImage) ? { ogImage: cleanHref(n.seoDefaults.ogImage) } : {}),
      ...(n.seoDefaults && 'ogImageMedia' in n.seoDefaults ? { ogImageMedia: n.seoDefaults.ogImageMedia ?? null } : {}),
    },
  }
  if (settings.seoDefaults.ogImageMedia == null) delete settings.seoDefaults.ogImageMedia
  if (admin) {
    settings.mapEmbed = url(n.mapEmbed, prev.mapEmbed) || prev.mapEmbed
    settings.mapCid = typeof n.mapCid === 'string' && /^\d{0,25}$/.test(n.mapCid.trim()) ? n.mapCid.trim() : prev.mapCid
    settings.areaServed = t(n.areaServed, prev.areaServed, 80) || prev.areaServed
    settings.acceptingNewPatients = typeof n.acceptingNewPatients === 'boolean' ? n.acceptingNewPatients : prev.acceptingNewPatients
    const gtm = typeof n.tracking?.gtmId === 'string' ? n.tracking.gtmId.trim().toUpperCase() : prev.tracking.gtmId
    if (gtm && !/^GTM-[A-Z0-9]+$/.test(gtm)) return json(400, { error: 'The Tag Manager ID looks like GTM-ABC1234. Leave it empty to load no tracking.' })
    settings.tracking = { gtmId: gtm }
    settings.hideFromGoogle = typeof n.hideFromGoogle === 'boolean' ? n.hideFromGoogle : prev.hideFromGoogle
  }
  const data: Record<string, unknown> = {}
  if (JSON.stringify(settings) !== JSON.stringify(prev)) data.model = JSON.stringify(settings)
  // GYA only: who gets the enquiry emails (To) and the copies (CC). Blank falls back to ENQUIRY_TO / ENQUIRY_CC.
  for (const [field, label] of [['enquiryRecipients', 'Enquiry recipients'], ['enquiryCc', 'Enquiry copies (CC)']] as const) {
    if (!admin || typeof body[field] !== 'string') continue
    const list = [...new Set(String(body[field]).split(/[,;]/).map((x) => x.trim()).filter(Boolean))]
    const bad = list.filter((x) => !validEmail(x))
    if (bad.length) return json(400, { error: `${label}: please check ${bad.join(', ')}` })
    if (list.join(', ') !== (g?.[field] || '')) data[field] = list.join(', ')
  }
  if (Object.keys(data).length) await payload.updateGlobal({ slug: 'site-settings', data, overrideAccess: true })
  return json(200, {
    ok: true, settings,
    enquiryRecipients: admin ? (data.enquiryRecipients ?? g?.enquiryRecipients ?? '') : undefined,
    enquiryCc: admin ? (data.enquiryCc ?? g?.enquiryCc ?? '') : undefined,
  })
}
