/**
 * Save a page from the page editor (Save changes). The page is checked by src/cms/pageSave.ts; the footer's
 * words, when sent, are saved to Site Settings and change every page. The previous version goes into the
 * page's history (the last 20 saves), from where it can be put back.
 */
import { json, sameOrigin, signedIn } from '@/dashboard/lib/routeAuth'
import { repoContent } from '@/dashboard/lib/content'
import { cleanFooter, cleanPage } from '@/cms/pageSave'
import { safeHistory } from '@/cms/sync/db'
import { todayCanberra } from '@/render/util'
import type { Page } from '@/render/types'

export const dynamic = 'force-dynamic'

export async function PATCH(req: Request, { params }: { params: Promise<{ key: string }> }) {
  if (!sameOrigin(req)) return json(403, { error: 'Not allowed.' })
  const auth = await signedIn(req)
  if (auth instanceof Response) return auth
  const { payload, user } = auth
  const { key } = await params
  let body: { page?: Partial<Page>; footer?: Record<string, any> } = {}
  try { body = await req.json() } catch { return json(400, { error: 'That did not arrive properly. Please try again.' }) }

  const repo = repoContent()
  const by = String(user.name || user.email)
  let page: Page | null = null
  if (key !== 'site' && body.page) {
    const found = await payload.find({ collection: 'pages', where: { key: { equals: key } }, limit: 1, depth: 0, overrideAccess: true })
    const doc = found.docs[0] as Record<string, any> | undefined
    if (!doc) return json(404, { error: 'This page is not in the dashboard yet. Ask GYA to run Import missing content.' })
    const prev = JSON.parse(doc.model) as Page
    const r = cleanPage(body.page, prev, repo.templates, { isAdmin: user.role === 'admin', today: todayCanberra() })
    page = r.page
    if (r.changed) {
      const history = [{ at: new Date().toISOString(), by, model: doc.model }, ...safeHistory(doc.history)].slice(0, 20)
      await payload.update({
        collection: 'pages', id: doc.id, overrideAccess: true,
        data: { title: page.title, lastmod: page.lastmod ?? '', updatedBy: by, model: JSON.stringify(page), history: JSON.stringify(history) },
      })
    }
  }
  let footer: Record<string, any> | null = null
  if (body.footer && typeof body.footer === 'object') {
    const g = (await payload.findGlobal({ slug: 'site-settings', overrideAccess: true, depth: 0 })) as Record<string, any>
    const prev = g?.footer ? JSON.parse(g.footer) : repo.chrome.footer.values
    footer = cleanFooter(body.footer, prev, repo.chrome.footer.fields)
    if (JSON.stringify(footer) !== JSON.stringify(prev)) {
      await payload.updateGlobal({ slug: 'site-settings', data: { footer: JSON.stringify(footer) }, overrideAccess: true })
    }
  }
  return json(200, { ok: true, page, footer })
}
