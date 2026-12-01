/** Who is calling a dashboard API route (cookie session), or null. */
import { getPayload, type Payload } from 'payload'
import config from '@payload-config'

export type RouteUser = { id: number | string; email: string; name?: string; role: 'admin' | 'editor'; mustChangePassword?: boolean }

export async function routeUser(req: Request): Promise<{ payload: Payload; user: RouteUser | null }> {
  const payload = await getPayload({ config })
  try {
    const { user } = await payload.auth({ headers: req.headers })
    if (!user || (user as { collection?: string }).collection !== 'users') return { payload, user: null }
    return { payload, user: user as unknown as RouteUser }
  } catch {
    return { payload, user: null }
  }
}

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

/** Signed in, with their own password chosen. */
export async function signedIn(req: Request): Promise<{ payload: Payload; user: RouteUser } | Response> {
  const { payload, user } = await routeUser(req)
  if (!user) return json(401, { error: 'Please sign in again.' })
  if (user.mustChangePassword) return json(403, { error: 'Please choose your own password first.' })
  return { payload, user }
}

/** Only requests from the dashboard's own pages (a form or script on another site cannot use a signed-in cookie). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') || req.headers.get('host'))
  } catch {
    return false
  }
}
