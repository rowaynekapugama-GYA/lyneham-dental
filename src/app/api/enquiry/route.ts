/**
 * Contact form relay through SMTP2GO, moved from v1.8.0's api/enquiry.js with the same address (/api/enquiry),
 * the same checks, the same replies and the same environment variables:
 *
 *   SMTP2GO_API_KEY  required
 *   SENDER_EMAIL     a from-address on an SMTP2GO-verified domain, e.g. "Lyneham Dental Care <website@lynehamdentalcare.com.au>"
 *   ENQUIRY_TO       comma-separated recipients; falls back to the list below
 *
 * New in 2.0.0: every submission is also saved to the dashboard's Enquiries with its form name, and the
 * recipients can be set in Site Settings (GYA only). Order: Site Settings, then ENQUIRY_TO, then the list below.
 * Nothing that was submitted is ever written to the logs.
 */
import { logEnquiry, savedRecipients } from '@/lib/enquiries'

export const dynamic = 'force-dynamic'

const FALLBACK_TO = ['admin@lynehamdentalcare.com.au', 'rowayne@gyaclients.com']

const clean = (v: unknown, max: number) => String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').trim().slice(0, max)
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } })

const notAllowed = () => json(405, { ok: false }, { Allow: 'POST' })
export const GET = notAllowed
export const PUT = notAllowed
export const DELETE = notAllowed
export const PATCH = notAllowed

/** Which form it came from, by the page it was sent from (the site has one form today: Contact). */
function formNameFor(page: string): string {
  if (page.startsWith('/contact')) return 'Contact form'
  return 'Website form'
}

export async function POST(req: Request) {
  let b: Record<string, unknown> = {}
  try {
    const raw = await req.text()
    b = raw ? JSON.parse(raw) : {}
    if (!b || typeof b !== 'object') b = {}
  } catch {
    b = {}
  }

  if (b.website) return json(200, { ok: true }) // honeypot: quietly ignore bots

  const name = clean(b.name, 120), phone = clean(b.phone, 40), email = clean(b.email, 160)
  const method = clean(b.contact_method, 20) || 'phone'
  const message = String(b.message == null ? '' : b.message).trim().slice(0, 3000)
  const page = clean(b.page, 200)
  if (!name || !phone || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !b.consent) {
    return json(400, { ok: false, error: 'Please complete name, phone, email and the privacy consent.' })
  }

  const record = { formName: formNameFor(page || '/contact/'), name, phone, email, contactMethod: method, message, page: page || '/contact/' }
  const key = process.env.SMTP2GO_API_KEY
  if (!key) {
    await logEnquiry({ ...record, emailStatus: 'not-configured' })
    return json(500, { ok: false, error: 'Email is not configured.' })
  }
  const fromSettings = await savedRecipients()
  const to = (fromSettings.length ? fromSettings : process.env.ENQUIRY_TO ? process.env.ENQUIRY_TO.split(',') : FALLBACK_TO).map((s) => s.trim()).filter(Boolean)
  const sender = process.env.SENDER_EMAIL || 'Lyneham Dental Care <website@lynehamdentalcare.com.au>'

  const rows: [string, string][] = [['Name', name], ['Phone', phone], ['Email', email], ['Preferred contact', method], ['Message', message || '(none)'], ['Sent from', page || '/contact/']]
  const text = 'New website enquiry\n\n' + rows.map(([k, v]) => `${k}: ${v}`).join('\n')
  const html = '<h2 style="font-family:Arial,sans-serif;color:#17618C">New website enquiry</h2><table style="font-family:Arial,sans-serif;font-size:14px;border-collapse:collapse">' +
    rows.map(([k, v]) => `<tr><td style="padding:6px 14px 6px 0;color:#5A7183;vertical-align:top">${k}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(v)}</td></tr>`).join('') + '</table>'

  try {
    const r = await fetch(process.env.SMTP2GO_ENDPOINT || 'https://api.smtp2go.com/v3/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: key, to, sender,
        subject: `Website enquiry from ${name}`,
        text_body: text, html_body: html,
        custom_headers: [{ header: 'Reply-To', value: email }],
      }),
    })
    const j = (await r.json().catch(() => ({}))) as { data?: { succeeded?: number } }
    const ok = r.ok && !!j?.data && (j.data.succeeded ?? 0) > 0
    if (!ok) console.error(`Enquiry email not accepted by SMTP2GO (status ${r.status})`)
    await logEnquiry({ ...record, emailStatus: ok ? 'sent' : 'failed' })
    return json(ok ? 200 : 502, { ok })
  } catch {
    console.error('Enquiry email could not reach SMTP2GO')
    await logEnquiry({ ...record, emailStatus: 'failed' })
    return json(502, { ok: false })
  }
}
