import { db, requireAdmin } from '@/dashboard/lib/auth'
import { UsersManager } from '@/dashboard/editors/UsersManager'

export const dynamic = 'force-dynamic'

export default async function UsersPage() {
  const user = await requireAdmin()
  const payload = await db()
  const { docs } = await payload.find({ collection: 'users', limit: 200, depth: 0, sort: 'name', overrideAccess: true })
  return (
    <>
      <div className="d-page-head">
        <div>
          <h1>Users</h1>
          <p>Who can sign in to this dashboard. Editors (the practice) can change everything except users, redirects and the GYA-only settings. Admins (GYA) can do everything. GYA only.</p>
        </div>
      </div>
      <UsersManager initial={(docs as any[]).map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role }))} me={String(user.id)} />
    </>
  )
}
