/** For the publish notice: when content last changed and when the website was last published. */
import { json, signedIn } from '@/dashboard/lib/routeAuth'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const auth = await signedIn(req)
  if (auth instanceof Response) return auth
  const s = (await auth.payload.findGlobal({ slug: 'site-status', overrideAccess: true, depth: 0 })) as Record<string, any>
  return json(200, {
    lastChangedAt: s?.lastChangedAt ?? null,
    lastPublishedAt: s?.lastPublishedAt ?? null,
    lastPublishedBy: s?.lastPublishedBy ?? null,
    lastPublishResult: s?.lastPublishResult ?? null,
    hookConfigured: Boolean(process.env.PUBLISH_HOOK_URL),
    role: auth.user.role,
  })
}
