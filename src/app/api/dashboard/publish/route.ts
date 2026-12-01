/**
 * Publish website: ask Vercel to rebuild (PUBLISH_HOOK_URL, the project's deploy hook). The build pulls
 * everything saved in the dashboard into the site's files and puts it live, in about two to three minutes.
 */
import { json, sameOrigin, signedIn } from '@/dashboard/lib/routeAuth'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json(403, { error: 'Not allowed.' })
  const auth = await signedIn(req)
  if (auth instanceof Response) return auth
  const { payload, user } = auth
  const hook = process.env.PUBLISH_HOOK_URL
  if (!hook) return json(200, { ok: false, message: 'Publishing is not set up yet: GYA needs to add the publish hook. Your changes are saved.' })
  let ok = false
  let code = ''
  try {
    const r = await fetch(hook, { method: 'POST' })
    ok = r.ok
    code = String(r.status)
  } catch {
    code = 'no answer'
  }
  try {
    await payload.updateGlobal({
      slug: 'site-status', overrideAccess: true, context: { skipStatus: true },
      data: ok
        ? { lastPublishedAt: new Date().toISOString(), lastPublishedBy: String(user.name || user.email), lastPublishResult: `started (${code})` }
        : { lastPublishResult: `failed (${code})` },
    })
  } catch { /* the status is best effort */ }
  return ok
    ? json(200, { ok: true, message: 'Publishing started. The website updates in about two to three minutes.' })
    : json(502, { error: 'Vercel did not accept the publish request. Please try again in a minute, or contact GYA.' })
}
