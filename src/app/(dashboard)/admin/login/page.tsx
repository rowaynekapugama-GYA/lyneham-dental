import { redirect } from 'next/navigation'
import { getUser, db } from '@/dashboard/lib/auth'
import { hasDatabase } from '@/dashboard/lib/site'
import { LoginForm, FirstUserForm } from '@/dashboard/ui/LoginForm'
import { NotSetUp } from '../NotSetUp'

export const dynamic = 'force-dynamic'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  if (!hasDatabase()) return <NotSetUp />
  const user = await getUser()
  if (user) redirect(user.mustChangePassword ? '/admin/change-password' : '/admin')
  const { expired } = await searchParams
  let first = false
  if (process.env.ALLOW_FIRST_USER === 'true') {
    try {
      first = (await (await db()).count({ collection: 'users', overrideAccess: true })).totalDocs === 0
    } catch { /* not migrated yet */ }
  }
  return (
    <div className="d-login">
      <div className="d-login-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/logo.png" alt="Lyneham Dental Care" />
        <h1>{first ? 'Create the first login' : 'Website dashboard'}</h1>
        {expired && <div className="d-notice warn">Your session ended. Please sign in again.</div>}
        {first ? <FirstUserForm /> : <LoginForm />}
      </div>
    </div>
  )
}
