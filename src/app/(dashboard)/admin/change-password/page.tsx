import { redirect } from 'next/navigation'
import { getUser } from '@/dashboard/lib/auth'
import { hasDatabase } from '@/dashboard/lib/site'
import { ChangePasswordForm } from '@/dashboard/ui/LoginForm'
import { NotSetUp } from '../NotSetUp'

export const dynamic = 'force-dynamic'

export default async function ChangePassword() {
  if (!hasDatabase()) return <NotSetUp />
  const user = await getUser()
  if (!user) redirect('/admin/login')
  return (
    <div className="d-login">
      <div className="d-login-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/logo.png" alt="Lyneham Dental Care" />
        <h1>Choose your password</h1>
        <ChangePasswordForm forced={!!user.mustChangePassword} />
      </div>
    </div>
  )
}
