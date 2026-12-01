import { requireUser } from '@/dashboard/lib/auth'
import { PostEditor } from '@/dashboard/editors/PostEditor'
import { siteBase } from '@/dashboard/lib/siteBase'
import { SITE } from '@/dashboard/lib/site'
import { todayCanberra } from '@/render/util'

export const dynamic = 'force-dynamic'

export default async function NewPost() {
  await requireUser()
  return <PostEditor initial={null} today={todayCanberra()} siteUrl={await siteBase()} siteName={SITE.name} />
}
