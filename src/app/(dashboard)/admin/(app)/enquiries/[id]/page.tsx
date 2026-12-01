import Link from 'next/link'
import { notFound } from 'next/navigation'
import { db, requireUser } from '@/dashboard/lib/auth'
import { EnquiryActions } from '@/dashboard/editors/EnquiryActions'
import { SITE } from '@/dashboard/lib/site'

export const dynamic = 'force-dynamic'

const fmt = (iso: string) => new Date(iso).toLocaleString('en-AU', { timeZone: SITE.timeZone, day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })

export default async function EnquiryDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireUser()
  const { id } = await params
  const payload = await db()
  const e: any = await payload.findByID({ collection: 'enquiries', id, depth: 0, overrideAccess: true }).catch(() => null)
  if (!e) notFound()
  return (
    <>
      <div className="d-page-head">
        <div>
          <Link href="/admin/enquiries" className="d-btn ghost sm" style={{ marginBottom: 8 }}>
            All enquiries
          </Link>
          <h1>{e.name || 'Enquiry'}</h1>
          <p>
            Received {fmt(e.createdAt)} through the {(e.formName || 'website form').toLowerCase()}.
          </p>
        </div>
      </div>
      <div className="d-grid-2">
        <div className="d-card">
          <h2>What was sent</h2>
          <dl className="d-kv">
            <dt>Name</dt>
            <dd>{e.name}</dd>
            <dt>Phone</dt>
            <dd>{e.phone ? <a href={`tel:${String(e.phone).replace(/[^\d+]/g, '')}`}>{e.phone}</a> : 'Not given'}</dd>
            <dt>Email</dt>
            <dd>{e.email ? <a href={`mailto:${e.email}`}>{e.email}</a> : 'Not given'}</dd>
            <dt>Prefers</dt>
            <dd>{e.contactMethod === 'email' ? 'Email' : 'Phone'}</dd>
            <dt>Message</dt>
            <dd style={{ whiteSpace: 'pre-wrap' }}>{e.message || 'No message'}</dd>
            <dt>Sent from</dt>
            <dd>{e.page}</dd>
            <dt>Email to the practice</dt>
            <dd>{e.emailStatus === 'sent' ? 'Emailed' : e.emailStatus === 'failed' ? 'The email did not go through: please follow up from here' : 'Email was not set up at the time'}</dd>
          </dl>
        </div>
        <div className="d-card">
          <h2>Follow up</h2>
          <EnquiryActions id={e.id} followedUp={Boolean(e.followedUp)} notes={e.notes || ''} />
        </div>
      </div>
    </>
  )
}
