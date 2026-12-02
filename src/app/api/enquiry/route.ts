/**
 * Contact form relay through SMTP2GO, moved from v1.8.0's api/enquiry.js with the same address (/api/enquiry),
 * the same checks, the same replies and the same environment variables:
 *
 *   SMTP2GO_API_KEY  required
 *   SENDER_EMAIL     a from-address on an SMTP2GO-verified domain, e.g. "Lyneham Dental Care <website@lynehamdentalcare.com.au>"
 *   ENQUIRY_TO       comma-separated recipients (To)
 *   ENQUIRY_CC       comma-separated copies (CC), new in 2.0.2
 *
 * New in 2.0.0: every submission is also saved to the dashboard's Enquiries with its form name.
 * New in 2.0.2: To and CC each come from Site Settings (GYA only), then the variable, then the default
 * (To admin@lynehamdentalcare.com.au, CC rowayne@gyaclients.com); invalid addresses are skipped and anyone
 * already in To is taken out of CC (src/lib/recipients.ts).
 * Nothing that was submitted, and no address, is ever written to the logs.
 */
import { logEnquiry, savedRecipients } from '@/lib/enquiries'
import { resolveRecipients } from '@/lib/recipients'

export const dynamic = 'force-dynamic'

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
  const saved = await savedRecipients()
  const { to, cc, toFrom, ccFrom, skipped } = resolveRecipients({
    settingsTo: saved.to, settingsCc: saved.cc, envTo: process.env.ENQUIRY_TO, envCc: process.env.ENQUIRY_CC,
  })
  if (skipped) console.error(`Enquiry recipients: ${skipped} invalid address(es) skipped (check Site Settings, ENQUIRY_TO and ENQUIRY_CC)`)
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
        api_key: key, to, ...(cc.length ? { cc } : {}), sender,
        subject: `Website enquiry from ${name}`,
        text_body: text, html_body: html,
        custom_headers: [{ header: 'Reply-To', value: email }],
      }),
    })
    // SMTP2GO can answer 200 and still report that nothing (or not everyone) was sent: check the counts
    const j = (await r.json().catch(() => ({}))) as { data?: { succeeded?: number; failed?: number } }
    const succeeded = Number(j?.data?.succeeded ?? 0)
    const failed = Number(j?.data?.failed ?? 0)
    const ok = r.ok && succeeded > 0
    if (!ok) console.error(`Enquiry email not accepted by SMTP2GO (status ${r.status}, ${succeeded} sent, ${failed} failed; To from ${toFrom}, CC from ${ccFrom})`)
    else if (failed > 0) console.error(`Enquiry email: SMTP2GO sent ${succeeded} and could not send ${failed} (To from ${toFrom}, CC from ${ccFrom})`)
    await logEnquiry({ ...record, emailStatus: ok ? 'sent' : 'failed' })
    return json(ok ? 200 : 502, { ok })
  } catch {
    console.error('Enquiry email could not reach SMTP2GO')
    await logEnquiry({ ...record, emailStatus: 'failed' })
    return json(502, { ok: false })
  }
}
