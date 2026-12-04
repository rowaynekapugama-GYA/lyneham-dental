/**
 * The page editor's canvas and the Preview button. POST from the dashboard (signed in, same site) with the page
 * as it is in the editor, saved or not:
 *
 *   doc     the page (or, for kind=post, the article)
 *   footer  the footer's words
 *   kind    page | site (only the footer editable) | post
 *   mode    edit (marks and the in-page editor script) | view (exactly as visitors will see it)
 *
 * Everything is checked the same way as a save (src/cms/pageSave.ts) before it is drawn. Never cached, never
 * indexed, and Tag Manager never loads here (only the live-domain copies of the pages carry it).
 */
import { getPayload } from 'payload'
import config from '@payload-config'
import { getUser } from '@/dashboard/lib/auth'
import { liveContent } from '@/dashboard/lib/content'
import { cleanFooter, cleanPage } from '@/cms/pageSave'
import { cleanPostBody } from '@/cms/sanitize'
import { makeCtx, renderPage, renderPostPage } from '@/render/page'
import { withBlogState } from '@/render/site'
import { todayCanberra } from '@/render/util'
import type { Page, Post } from '@/render/types'

export const dynamic = 'force-dynamic'

const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } })

const sameSite = (req: Request) => {
  const o = req.headers.get('origin')
  if (!o) return true
  try { return new URL(o).host === (req.headers.get('x-forwarded-host') || req.headers.get('host')) } catch { return false }
}

export async function GET() {
  return html('<!DOCTYPE html><title>Preview</title><p>Open a page from the dashboard to preview it.</p>', 405)
}

export async function POST(req: Request) {
  if (!sameSite(req)) return html('Not allowed', 403)
  const user = await getUser()
  if (!user) return html('<!DOCTYPE html><title>Signed out</title><p>Please sign in to the dashboard again.</p>', 401)
  const form = await req.formData()
  const kind = String(form.get('kind') || 'page')
  const edit = String(form.get('mode') || 'view') === 'edit'
  const parse = (k: string) => { try { return JSON.parse(String(form.get(k) || 'null')) } catch { return null } }
  const payload = await getPayload({ config })
  let content = await liveContent(payload)

  const footerIn = parse('footer')
  if (footerIn && typeof footerIn === 'object') {
    content = { ...content, chrome: { ...content.chrome, footer: { ...content.chrome.footer, values: cleanFooter(footerIn, content.chrome.footer.values, content.chrome.footer.fields) } } }
  }

  let out = ''
  if (kind === 'post') {
    const p = (parse('doc') || {}) as Partial<Post>
    const post: Post = {
      slug: String(p.slug || 'article'), status: 'published', title: String(p.title || 'Untitled article').replace(/[<>]/g, ''), date: String(p.date || todayCanberra()),
      author: String(p.author || ''), category: String(p.category || ''), summary: String(p.summary || ''), image: String(p.image || ''),
      imageAlt: String(p.imageAlt || '').replace(/"/g, '&quot;'), body: cleanPostBody(String(p.body || '')), seo: { metaTitle: String(p.seo?.metaTitle || ''), metaDescription: String(p.seo?.metaDescription || ''), noindex: false }, lastmod: null,
    }
    content = withBlogState({ ...content, posts: [...content.posts.filter((x) => x.slug !== post.slug), post] })
    out = renderPostPage(post, makeCtx(content))
  } else {
    const docIn = (parse('doc') || {}) as Partial<Page>
    const key = kind === 'site' ? 'home' : String(docIn.key || '')
    const prev = content.pages.find((p) => p.key === key)
    if (!prev) return html('<!DOCTYPE html><title>Not found</title><p>That page is not in the dashboard.</p>', 404)
    const page = kind === 'site' ? prev : cleanPage(docIn, prev, content.templates, { isAdmin: user.role === 'admin', today: todayCanberra() }).page
    content = withBlogState({ ...content, pages: content.pages.map((p) => (p.key === key ? page : p)) })
    const ctx = makeCtx(content, { edit, editSections: kind !== 'site' })
    out = renderPage(page, ctx)
    if (edit) {
      const data = JSON.stringify({ kind, key }).replace(/</g, '\\u003c')
      out = out.replace(/<\/body>/, `<script id="ldc-edit-data" type="application/json">${data}</script>\n<script src="/admin-assets/page-edit.js?v=2.0.0"></script>\n</body>`)
    }
  }
  return html(out)
}
