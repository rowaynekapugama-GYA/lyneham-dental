import { notFound } from 'next/navigation'
import { db, requireUser } from '@/dashboard/lib/auth'
import { PageEditor, type TemplateDefs } from '@/dashboard/editors/PageEditor'
import { repoContent } from '@/dashboard/lib/content'
import { siteBase } from '@/dashboard/lib/siteBase'
import { SITE } from '@/dashboard/lib/site'
import { safeHistory } from '@/cms/sync/db'
import type { FieldValue, Page } from '@/render/types'

export const dynamic = 'force-dynamic'

export default async function EditPage({ params }: { params: Promise<{ key: string }> }) {
  const user = await requireUser()
  const { key } = await params
  const payload = await db()
  const repo = repoContent()
  const isSite = key === 'site'
  const found = await payload.find({ collection: 'pages', where: { key: { equals: isSite ? 'home' : key } }, limit: 1, depth: 0, overrideAccess: true })
  const doc = found.docs[0] as Record<string, any> | undefined
  if (!doc) notFound()
  const page = JSON.parse(doc.model) as Page
  const g = (await payload.findGlobal({ slug: 'site-settings', overrideAccess: true, depth: 0 })) as Record<string, any>
  const footer = g?.footer ? JSON.parse(g.footer) : repo.chrome.footer.values

  // what the editor needs to know about this page's sections (the HTML itself stays on the server)
  const defs: TemplateDefs = {}
  for (const s of page.sections) {
    const t = repo.templates[s.template]
    if (!t) continue
    const lists: TemplateDefs[string]['lists'] = {}
    const inLists = new Set<string>()
    for (const [lid, l] of Object.entries(t.lists || {})) {
      lists[lid] = { label: l.label, items: {} }
      for (const [id, html] of Object.entries(l.items)) {
        const ks = [...new Set([...html.matchAll(/\{\{(f\d+)/g)].map((m) => m[1]))]
        lists[lid].items[id] = ks
        ks.forEach((k) => inLists.add(k))
      }
    }
    const outside = Object.keys(t.fields).filter((k) => !inLists.has(k))
    defs[s.template] = { label: t.label, block: t.block, fields: t.fields as TemplateDefs[string]['fields'], outside, lists }
  }
  // the approved photos, for "Put back the original photo"
  const originals: Record<string, FieldValue> = {}
  const approved = repo.pages.find((p) => p.key === page.key)
  for (const s of approved?.sections || []) {
    const t = repo.templates[s.template]
    for (const [k, v] of Object.entries(s.fields)) if (t?.fields[k]?.type === 'image') originals[`${s.sectionId}|${k}`] = v
  }
  const routes = repo.pages.filter((p) => p.route).map((p) => ({ title: p.title, route: p.route as string })).sort((a, b) => a.route.localeCompare(b.route))
  return (
    <PageEditor
      kind={isSite ? 'site' : 'page'}
      initial={page}
      footer={footer}
      footerDefs={repo.chrome.footer.fields as any}
      defs={defs}
      originals={originals}
      siteUrl={await siteBase()}
      siteName={SITE.name}
      isAdmin={user.role === 'admin'}
      routes={routes}
      history={isSite ? [] : safeHistory(doc.history)}
    />
  )
}
