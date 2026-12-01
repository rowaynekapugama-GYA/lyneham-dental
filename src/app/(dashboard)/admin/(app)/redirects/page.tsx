import { db, requireAdmin } from '@/dashboard/lib/auth'
import { RedirectsManager } from '@/dashboard/editors/RedirectsManager'

export const dynamic = 'force-dynamic'

export default async function RedirectsPage() {
  await requireAdmin()
  const payload = await db()
  const { docs } = await payload.find({ collection: 'redirects', limit: 1000, depth: 0, sort: 'from', overrideAccess: true, pagination: false })
  return (
    <>
      <div className="d-page-head">
        <div>
          <h1>Redirects</h1>
          <p>Send an address to another page, in one step. Takes effect after Publish website. GYA only.</p>
        </div>
      </div>
      <RedirectsManager initial={(docs as any[]).map((d) => ({ id: d.id, from: d.from, to: d.to, permanent: d.permanent !== false }))} />
    </>
  )
}
