import { redirect } from 'next/navigation'
import { requireUser } from '@/dashboard/lib/auth'

/** The team is part of the approved Our Team page, so Team opens that page in the page editor. */
export default async function Team() {
  await requireUser()
  redirect('/admin/pages/our-team')
}
