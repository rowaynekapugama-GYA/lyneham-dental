import { notFound } from 'next/navigation'
import { db, requireUser } from '@/dashboard/lib/auth'
import { PostEditor } from '@/dashboard/editors/PostEditor'
import { siteBase } from '@/dashboard/lib/siteBase'
import { SITE } from '@/dashboard/lib/site'
import { todayCanberra } from '@/render/util'

export const dynamic = 'force-dynamic'

export default async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  await requireUser()
  const { id } = await params
  const payload = await db()
  const doc = await payload.findByID({ collection: 'posts', id, depth: 0, overrideAccess: true }).catch(() => null)
  if (!doc) notFound()
  return <PostEditor initial={doc} today={todayCanberra()} siteUrl={await siteBase()} siteName={SITE.name} />
}
