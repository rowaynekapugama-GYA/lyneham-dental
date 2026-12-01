import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'

export type DashboardUser = { id: number | string; email: string; name?: string | null; role: 'admin' | 'editor'; mustChangePassword?: boolean }

/** The signed-in dashboard user from the Payload session cookie, or null. Server components only. */
export async function getUser(): Promise<DashboardUser | null> {
  try {
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: await headers() })
    if (!user || (user as { collection?: string }).collection !== 'users') return null
    const u = user as unknown as Record<string, unknown>
    return { id: u.id as number, email: String(u.email), name: (u.name as string) || null, role: u.role === 'admin' ? 'admin' : 'editor', mustChangePassword: !!u.mustChangePassword }
  } catch {
    return null
  }
}

export async function db() {
  return getPayload({ config })
}

/** For pages: the user, or the sign in screen (pages render in parallel with the layout's own check). */
export async function requireUser(opts: { allowPasswordChange?: boolean } = {}): Promise<DashboardUser> {
  const user = await getUser()
  if (!user) redirect('/admin/login')
  if (user.mustChangePassword && !opts.allowPasswordChange) redirect('/admin/change-password')
  return user
}

/** GYA only: anyone else gets "That page is not here". */
export async function requireAdmin(): Promise<DashboardUser> {
  const user = await requireUser()
  if (user.role !== 'admin') {
    const { notFound } = await import('next/navigation')
    notFound()
  }
  return user
}
