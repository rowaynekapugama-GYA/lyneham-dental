/** Enquiries as a CSV file for Excel (signed-in staff only; never cached). */
import { json, signedIn } from '@/dashboard/lib/routeAuth'
import { SITE } from '@/dashboard/lib/site'

export const dynamic = 'force-dynamic'

const cell = (v: unknown) => {
  let s = String(v ?? '')
  // a cell that starts like a formula is kept as text in Excel
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return `"${s.replace(/"/g, '""')}"`
}

export async function GET(req: Request) {
  const auth = await signedIn(req)
  if (auth instanceof Response) return auth
  const r = await auth.payload.find({ collection: 'enquiries', limit: 10000, sort: '-createdAt', depth: 0, overrideAccess: true, pagination: false })
  const head = ['Received', 'Form', 'Name', 'Phone', 'Email', 'Preferred contact', 'Message', 'Sent from', 'Email status', 'Followed up', 'Notes']
  const rows = (r.docs as Record<string, any>[]).map((e) => [
    new Date(e.createdAt).toLocaleString('en-AU', { timeZone: SITE.timeZone }), e.formName, e.name, e.phone, e.email, e.contactMethod, e.message, e.page,
    e.emailStatus, e.followedUp ? 'Yes' : 'No', e.notes,
  ])
  const csv = '﻿' + [head, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="enquiries.csv"',
      'cache-control': 'no-store',
    },
  })
}
