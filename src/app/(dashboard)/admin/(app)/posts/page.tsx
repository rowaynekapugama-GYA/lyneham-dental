import Link from 'next/link'
import { db, requireUser } from '@/dashboard/lib/auth'
import { PostsTable } from '@/dashboard/editors/PostsTable'
import { siteBase } from '@/dashboard/lib/siteBase'

export const dynamic = 'force-dynamic'

export default async function PostsList() {
  await requireUser()
  const payload = await db()
  const { docs } = await payload.find({ collection: 'posts', limit: 500, depth: 0, sort: '-date', overrideAccess: true, pagination: false })
  const rows = (docs as any[]).map((d) => ({ id: d.id, title: d.title, slug: d.slug, status: d.status, category: d.category || '', date: d.date || '' }))
  return (
    <>
      <div className="d-page-head">
        <div>
          <h1>Blog Posts</h1>
          <p>Articles for the Blog page. Publishing an article adds it to the blog, the sitemap and Google&apos;s article details the next time the website is published.</p>
        </div>
        <div className="d-actions">
          <Link className="d-btn primary" href="/admin/posts/new">
            + Write a new article
          </Link>
        </div>
      </div>
      <PostsTable rows={rows} base={await siteBase()} />
    </>
  )
}
