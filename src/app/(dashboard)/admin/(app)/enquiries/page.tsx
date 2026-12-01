import Link from 'next/link'
import { db, requireUser } from '@/dashboard/lib/auth'
import { fmtWhen } from '@/dashboard/lib/site'

export const dynamic = 'force-dynamic'

export default async function EnquiriesList({ searchParams }: { searchParams: Promise<{ page?: string; f?: string; q?: string }> }) {
  await requireUser()
  const { page = '1', f = '', q = '' } = await searchParams
  const payload = await db()
  const and: any[] = []
  if (f === 'open') and.push({ followedUp: { not_equals: true } })
  const term = q.trim().slice(0, 80)
  if (term) and.push({ or: [{ name: { like: term } }, { email: { like: term } }, { phone: { like: term } }, { message: { like: term } }] })
  const r = await payload.find({ collection: 'enquiries', limit: 30, page: Number(page) || 1, sort: '-createdAt', depth: 0, where: and.length ? { and } : undefined, overrideAccess: true })
  const qs = (extra: Record<string, string | number>) => {
    const p = new URLSearchParams()
    if (f) p.set('f', f)
    for (const [k, v] of Object.entries(extra)) p.set(k, String(v))
    const s = p.toString()
    return s ? `?${s}` : ''
  }
  return (
    <>
      <div className="d-page-head">
        <div>
          <h1>Enquiries</h1>
          <p>Every message sent through the website&apos;s contact form, with the form it came from. Each one is also emailed to the practice. These are patients&apos; details: keep them in the dashboard.</p>
        </div>
        <div className="d-actions">
          <a className="d-btn" href="/api/dashboard/enquiries-csv">
            Download for Excel (CSV)
          </a>
        </div>
      </div>
      <div className="d-tabs">
        <Link href="/admin/enquiries" className={!f ? 'active' : ''}>
          All
        </Link>
        <Link href="/admin/enquiries?f=open" className={f === 'open' ? 'active' : ''}>
          Not followed up
        </Link>
      </div>
      <form method="get" style={{ marginBottom: 14, display: 'flex', gap: 8, maxWidth: 520 }}>
        {f && <input type="hidden" name="f" value={f} />}
        <input className="d-input" type="search" name="q" defaultValue={term} placeholder="Search by name, email, phone or message" aria-label="Search enquiries" />
        <button className="d-btn" type="submit">
          Search
        </button>
      </form>
      <div className="d-card tight">
        {r.docs.length ? (
          <table className="d-table">
            <thead>
              <tr>
                <th>Received</th>
                <th>Who</th>
                <th>Contact</th>
                <th>Email sent</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {r.docs.map((e: any) => (
                <tr key={e.id}>
                  <td className="muted">{fmtWhen(e.createdAt)}</td>
                  <td>
                    <Link className="title" href={`/admin/enquiries/${e.id}`}>
                      {e.name || '(no name)'}
                    </Link>
                    <div className="muted">{e.formName || 'Website form'}</div>
                  </td>
                  <td>
                    <div>{e.email}</div>
                    <div className="muted">{e.phone}</div>
                  </td>
                  <td>{e.emailStatus === 'sent' ? <span className="d-badge ok">Sent</span> : e.emailStatus === 'failed' ? <span className="d-badge danger">Failed</span> : <span className="d-badge">Not set up</span>}</td>
                  <td>{e.followedUp ? <span className="d-badge ok">Followed up</span> : <span className="d-badge warn">To follow up</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="d-empty">No enquiries {f || term ? 'match' : 'yet'}.</div>
        )}
      </div>
      {r.totalPages > 1 && (
        <div className="d-actions">
          {r.hasPrevPage && (
            <Link className="d-btn sm" href={`/admin/enquiries${qs({ page: r.page! - 1, ...(term ? { q: term } : {}) })}`}>
              Previous
            </Link>
          )}
          <span className="d-help">
            Page {r.page} of {r.totalPages}
          </span>
          {r.hasNextPage && (
            <Link className="d-btn sm" href={`/admin/enquiries${qs({ page: r.page! + 1, ...(term ? { q: term } : {}) })}`}>
              Next
            </Link>
          )}
        </div>
      )}
    </>
  )
}
