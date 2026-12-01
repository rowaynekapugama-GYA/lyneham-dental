/**
 * GYA only. Import missing content: copies whatever the database does not have yet from the repo's files.
 * Reset from files: makes the database match the repo's files exactly (each page's dashboard version is kept
 * in its history first). Enquiries, users and the Media Library are never touched.
 */
import { json, sameOrigin, signedIn } from '@/dashboard/lib/routeAuth'
import { readSnapshot } from '@/cms/sync/files'
import { importContent } from '@/cms/sync/db'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json(403, { error: 'Not allowed.' })
  const auth = await signedIn(req)
  if (auth instanceof Response) return auth
  if (auth.user.role !== 'admin') return json(403, { error: 'Only GYA can do this.' })
  const mode = new URL(req.url).searchParams.get('mode') === 'reset' ? 'reset' : 'missing'
  const r = await importContent(auth.payload, readSnapshot(), mode)
  try {
    await auth.payload.updateGlobal({ slug: 'site-status', data: { lastChangedAt: new Date().toISOString() }, overrideAccess: true, context: { skipStatus: true } })
  } catch { /* best effort */ }
  return json(200, { ok: true, mode, ...r })
}
