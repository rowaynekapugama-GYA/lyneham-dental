/** Blog Posts: write a new article (saved as a draft or published). */
import { json, sameOrigin, signedIn } from '@/dashboard/lib/routeAuth'
import { postData } from './shared'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json(403, { error: 'Not allowed.' })
  const auth = await signedIn(req)
  if (auth instanceof Response) return auth
  let body: Record<string, any> = {}
  try { body = await req.json() } catch { /* empty */ }
  const data = await postData(auth.payload, body)
  if (typeof data === 'string') return json(400, { error: data })
  const doc = await auth.payload.create({ collection: 'posts', data, overrideAccess: true, depth: 1 })
  return json(200, { ok: true, doc })
}
