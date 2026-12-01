/** Blog Posts: save, publish, unpublish or delete one article. */
import { json, sameOrigin, signedIn } from '@/dashboard/lib/routeAuth'
import { postData } from '../shared'

export const dynamic = 'force-dynamic'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json(403, { error: 'Not allowed.' })
  const auth = await signedIn(req)
  if (auth instanceof Response) return auth
  const { id } = await params
  const current = await auth.payload.findByID({ collection: 'posts', id, depth: 0, overrideAccess: true }).catch(() => null)
  if (!current) return json(404, { error: 'That article is not here any more.' })
  let body: Record<string, any> = {}
  try { body = await req.json() } catch { /* empty */ }
  const data = await postData(auth.payload, body, current as Record<string, any>)
  if (typeof data === 'string') return json(400, { error: data })
  const doc = await auth.payload.update({ collection: 'posts', id, data, overrideAccess: true, depth: 1 })
  return json(200, { ok: true, doc })
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json(403, { error: 'Not allowed.' })
  const auth = await signedIn(req)
  if (auth instanceof Response) return auth
  const { id } = await params
  await auth.payload.delete({ collection: 'posts', id, overrideAccess: true }).catch(() => null)
  return json(200, { ok: true })
}
