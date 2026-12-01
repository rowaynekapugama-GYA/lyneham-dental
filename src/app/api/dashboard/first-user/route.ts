/**
 * The first login. Only while ALLOW_FIRST_USER is "true" in Vercel and there are no users at all; the
 * account made is always a GYA admin. Remove ALLOW_FIRST_USER straight after (README-CMS.md).
 */
import { getPayload } from 'payload'
import config from '@payload-config'
import { json, sameOrigin } from '@/dashboard/lib/routeAuth'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json(403, { error: 'Not allowed.' })
  if (process.env.ALLOW_FIRST_USER !== 'true') return json(404, { error: 'Not found.' })
  const payload = await getPayload({ config })
  if ((await payload.count({ collection: 'users', overrideAccess: true })).totalDocs > 0) return json(409, { error: 'The first login has already been made. Please sign in.' })
  let b: Record<string, unknown> = {}
  try { b = await req.json() } catch { /* empty */ }
  const email = String(b.email || '').trim().toLowerCase()
  const password = String(b.password || '')
  const name = String(b.name || '').replace(/<[^>]*>/g, '').trim().slice(0, 80)
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(400, { error: 'Please check the email address.' })
  if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return json(400, { error: 'Use at least 10 characters with letters and numbers.' })
  await payload.create({ collection: 'users', overrideAccess: true, data: { email, password, name: name || 'GYA', role: 'admin', mustChangePassword: false } as never })
  return json(200, { ok: true })
}
