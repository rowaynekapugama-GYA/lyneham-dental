import { redirect } from 'next/navigation'
import { getUser } from '@/dashboard/lib/auth'
import { hasDatabase, SITE } from '@/dashboard/lib/site'
import { Shell } from '@/dashboard/ui/Shell'
import { siteBase } from '@/dashboard/lib/siteBase'
import { NotSetUp } from '../NotSetUp'

export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!hasDatabase()) return <NotSetUp />
  const user = await getUser()
  if (!user) redirect('/admin/login')
  if (user.mustChangePassword) redirect('/admin/change-password')
  return (
    <Shell user={user} siteName={SITE.name} siteUrl={await siteBase()}>
      {children}
    </Shell>
  )
}
