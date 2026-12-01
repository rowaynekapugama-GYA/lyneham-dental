import { db, requireUser } from '@/dashboard/lib/auth'
import { SeoOverview } from '@/dashboard/editors/SeoOverview'
import { liveContent } from '@/dashboard/lib/content'
import { makeCtx, resolvePlain } from '@/render/page'

export const dynamic = 'force-dynamic'

export default async function Seo() {
  const user = await requireUser()
  const payload = await db()
  const content = await liveContent(payload)
  const ctx = makeCtx(content)
  const rows = [
    ...content.pages.map((p) => ({
      kind: 'page' as const, id: p.key, title: p.title, route: p.route, metaTitle: p.seo.metaTitle, metaDescription: p.seo.metaDescription,
      shownTitle: resolvePlain(p.seo.metaTitle, ctx), shownDescription: resolvePlain(p.seo.metaDescription, ctx), hidden: !!(p.seo.noindex || p.seo.robots || (p.route === '/blog/' && !content.posts.some((x) => x.status === 'published'))),
    })),
    ...(await payload.find({ collection: 'posts', limit: 500, depth: 0, overrideAccess: true, pagination: false })).docs.map((d: any) => ({
      kind: 'post' as const, id: String(d.id), title: d.title, route: `/blog/${d.slug}/`, metaTitle: d.seoTitle || '', metaDescription: d.seoDescription || '',
      shownTitle: d.seoTitle || `${d.title} | Lyneham Dental Care`, shownDescription: d.seoDescription || d.summary || '', hidden: d.status !== 'published' || !!d.noindex,
    })),
  ]
  return (
    <>
      <div className="d-page-head">
        <div>
          <h1>SEO</h1>
          <p>How every page and article appears in Google: the title and description, with a verdict on each. Click Edit to change them with a Google-style preview.</p>
        </div>
      </div>
      <SeoOverview rows={rows} isAdmin={user.role === 'admin'} />
    </>
  )
}
