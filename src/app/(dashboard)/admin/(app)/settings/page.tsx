import { db, requireUser } from '@/dashboard/lib/auth'
import { SettingsForm } from '@/dashboard/editors/SettingsForm'
import { repoContent } from '@/dashboard/lib/content'

export const dynamic = 'force-dynamic'

export default async function Settings() {
  const user = await requireUser()
  const payload = await db()
  const g = (await payload.findGlobal({ slug: 'site-settings', overrideAccess: true, depth: 0 })) as Record<string, any>
  const settings = g?.model ? JSON.parse(g.model) : repoContent().settings
  return (
    <>
      <div className="d-page-head">
        <div>
          <h1>Site Settings</h1>
          <p>The practice details used across the website: in the header and footer, on the contact page, in the shaded details on every page and in what Google is told about the practice. Change them once here.</p>
        </div>
      </div>
      <SettingsForm
        initial={settings}
        recipients={user.role === 'admin' ? String(g?.enquiryRecipients || '') : null}
        copies={user.role === 'admin' ? String(g?.enquiryCc || '') : null}
        isAdmin={user.role === 'admin'}
      />
    </>
  )
}
