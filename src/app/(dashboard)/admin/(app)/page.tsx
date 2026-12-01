import Link from 'next/link'
import { db, requireUser } from '@/dashboard/lib/auth'
import { PublishPanel } from '@/dashboard/ui/PublishPanel'
import { Icons } from '@/dashboard/ui/Icons'
import { fmtWhen, SITE } from '@/dashboard/lib/site'
import { repoContent } from '@/dashboard/lib/content'

export const dynamic = 'force-dynamic'

export default async function Dashboard() {
  const user = await requireUser()
  const payload = await db()
  const [enquiries, pages, posts] = await Promise.all([
    payload.find({ collection: 'enquiries', limit: 6, sort: '-createdAt', depth: 0, overrideAccess: true }),
    payload.find({ collection: 'pages', limit: 6, sort: '-updatedAt', depth: 0, overrideAccess: true }),
    payload.count({ collection: 'posts', overrideAccess: true }),
  ])
  const hour = Number(new Date().toLocaleString('en-AU', { timeZone: SITE.timeZone, hour: 'numeric', hour12: false }))
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const first = (user.name || user.email).split(/[\s@]/)[0]
  const repo = repoContent()
  const home = repo.pages.find((p) => p.key === 'home')
  const homeSections = (home?.sections || []).map((s) => repo.templates[s.template]?.label.split(':')[0]).filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 5).join(', ')
  const PagesI = Icons.pages
  const PostsI = Icons.posts
  const MediaI = Icons.media
  return (
    <>
      <div className="d-welcome">
        <h1>
          {greeting}, {first}.
        </h1>
        <p>
          This is where you update the {SITE.name} website. Edit a page or your practice details, click Save changes, then click Publish website when you are ready for the changes to go live. Enquiries from the website arrive here on their own.
        </p>
      </div>

      <PublishPanel showImport={user.role === 'admin'} />

      <div className="d-card">
        <h2>Quick actions</h2>
        <div className="d-quick">
          <Link href="/admin/pages/home">
            <span className="ic">
              <PagesI />
            </span>
            <span>
              <strong>Edit the homepage</strong>
              <small>{homeSections}</small>
            </span>
          </Link>
          <Link href="/admin/posts/new">
            <span className="ic">
              <PostsI />
            </span>
            <span>
              <strong>Write a blog post</strong>
              <small>{posts.totalDocs} article{posts.totalDocs === 1 ? '' : 's'} so far</small>
            </span>
          </Link>
          <Link href="/admin/media">
            <span className="ic">
              <MediaI />
            </span>
            <span>
              <strong>Upload photos</strong>
              <small>Then choose them on any page</small>
            </span>
          </Link>
        </div>
      </div>

      <div className="d-grid-2">
        <div className="d-card tight">
          <div style={{ padding: '16px 20px 0' }}>
            <h2>Latest enquiries</h2>
          </div>
          {enquiries.docs.length ? (
            <table className="d-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {enquiries.docs.map((e: any) => (
                  <tr key={e.id}>
                    <td className="muted">{fmtWhen(e.createdAt)}</td>
                    <td>
                      <Link className="title" href={`/admin/enquiries/${e.id}`}>
                        {e.name || e.email}
                      </Link>
                      <div className="muted">{e.formName || 'Website form'}</div>
                    </td>
                    <td>{e.followedUp ? <span className="d-badge ok">Followed up</span> : <span className="d-badge warn">To follow up</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="d-empty">No enquiries yet. They appear here the moment someone sends the contact form on the website.</div>
          )}
          <div style={{ padding: '12px 20px' }}>
            <Link href="/admin/enquiries">All enquiries</Link>
          </div>
        </div>
        <div className="d-card tight">
          <div style={{ padding: '16px 20px 0' }}>
            <h2>Recently edited pages</h2>
          </div>
          <table className="d-table">
            <thead>
              <tr>
                <th>Page</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {pages.docs.map((p: any) => (
                <tr key={p.id}>
                  <td>
                    <Link className="title" href={`/admin/pages/${p.key}`}>
                      {p.title}
                    </Link>
                    <div className="muted">{p.route || 'Page not found (404)'}</div>
                  </td>
                  <td className="muted">{fmtWhen(p.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ padding: '12px 20px' }}>
            <Link href="/admin/pages">All pages</Link>
          </div>
        </div>
      </div>
    </>
  )
}
