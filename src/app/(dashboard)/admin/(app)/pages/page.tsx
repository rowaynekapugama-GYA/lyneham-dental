import { db, requireUser } from '@/dashboard/lib/auth'
import { siteBase } from '@/dashboard/lib/siteBase'
import { PagesList } from '@/dashboard/editors/PagesList'
import { repoContent } from '@/dashboard/lib/content'

export const dynamic = 'force-dynamic'

const GROUPS = ['Main pages', 'Treatments and services', 'Team', 'Suburb pages', 'Legal and practice information']

export default async function Pages() {
  await requireUser()
  const payload = await db()
  const base = await siteBase()
  const { docs } = await payload.find({ collection: 'pages', limit: 500, depth: 0, overrideAccess: true, pagination: false })
  const order = repoContent().pages.map((p) => p.key)
  const rank = (route: string | null) => (route === '/' ? 0 : !route ? 99 : route.split('/').length)
  const rows = (docs as any[])
    .map((d) => ({ key: d.key, title: d.title, route: d.route || null, group: d.group, updatedAt: d.updatedAt, updatedBy: d.updatedBy || '' }))
    .sort((a, b) => rank(a.route) - rank(b.route) || order.indexOf(a.key) - order.indexOf(b.key))
  return (
    <>
      <div className="d-page-head">
        <div>
          <h1>Pages</h1>
          <p>Every page on the website, grouped as they are in the menu. Open one to change its wording, photos, links and search settings. Changes go live after you Publish website.</p>
        </div>
      </div>
      <PagesList rows={rows} groups={GROUPS} base={base} />
    </>
  )
}
