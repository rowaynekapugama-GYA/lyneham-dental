/**
 * The dashboard's database to and from the content model.
 *
 *   importContent(payload, snapshot, 'missing')  adds whatever the database does not have yet (Import missing content)
 *   importContent(payload, snapshot, 'reset')    makes the database match the files exactly (Reset from files)
 *   exportContent(payload)                       the database as a snapshot (the build's pull), or null when empty
 *
 * Enquiries, users and the Media Library are never touched by either.
 */
import type { Payload } from 'payload'
import type { Page, Post, Redirect } from '../../render/types'
import type { Snapshot } from './files'

const ctx = { skipStatus: true }
type Doc = Record<string, any>

export const postToDoc = (p: Post): Doc => ({
  slug: p.slug, status: p.status, title: p.title, date: p.date, author: p.author, category: p.category, summary: p.summary,
  image: p.image, imageMedia: p.imageMedia ?? null, imageAlt: p.imageAlt, body: p.body,
  seoTitle: p.seo?.metaTitle || '', seoDescription: p.seo?.metaDescription || '', noindex: !!p.seo?.noindex, lastmod: p.lastmod || '',
})

export const docToPost = (d: Doc): Post => ({
  slug: d.slug, status: d.status === 'published' ? 'published' : 'draft', title: d.title || '', date: d.date || '',
  author: d.author || '', category: d.category || '', summary: d.summary || '', image: d.image || '',
  imageMedia: d.imageMedia && typeof d.imageMedia === 'object' ? d.imageMedia.id : d.imageMedia ?? null,
  imageAlt: d.imageAlt || '', body: d.body || '',
  seo: { metaTitle: d.seoTitle || '', metaDescription: d.seoDescription || '', noindex: !!d.noindex },
  lastmod: d.lastmod || null,
})

export const pageToDoc = (p: Page): Doc => ({ key: p.key, title: p.title, route: p.route ?? '', group: p.group, lastmod: p.lastmod ?? '', model: JSON.stringify(p) })

async function all(payload: Payload, collection: 'pages' | 'posts' | 'redirects'): Promise<Doc[]> {
  const r = await payload.find({ collection, limit: 1000, depth: 0, overrideAccess: true, pagination: false })
  return r.docs as Doc[]
}

export async function importContent(payload: Payload, s: Snapshot, mode: 'missing' | 'reset'): Promise<{ added: number; updated: number; removed: number }> {
  let added = 0, updated = 0, removed = 0
  const pages = new Map((await all(payload, 'pages')).map((d) => [d.key, d]))
  for (const p of s.pages) {
    const have = pages.get(p.key)
    if (!have) { await payload.create({ collection: 'pages', data: pageToDoc(p), overrideAccess: true, context: ctx }); added++ }
    else if (mode === 'reset' && have.model !== JSON.stringify(p)) {
      const history = [{ at: new Date().toISOString(), by: 'Reset from files', model: have.model }, ...safeHistory(have.history)].slice(0, 20)
      await payload.update({ collection: 'pages', id: have.id, data: { ...pageToDoc(p), history: JSON.stringify(history) }, overrideAccess: true, context: ctx })
      updated++
    }
  }
  if (mode === 'reset') for (const [key, d] of pages) if (!s.pages.some((p) => p.key === key)) { await payload.delete({ collection: 'pages', id: d.id, overrideAccess: true, context: ctx }); removed++ }

  const g = (await payload.findGlobal({ slug: 'site-settings', overrideAccess: true, depth: 0 })) as Doc
  const data: Doc = {}
  if (!g?.model || mode === 'reset') data.model = JSON.stringify(s.settings)
  if (!g?.footer || mode === 'reset') data.footer = JSON.stringify(s.footerValues)
  if (Object.keys(data).length && (data.model !== g?.model || data.footer !== g?.footer)) {
    await payload.updateGlobal({ slug: 'site-settings', data, overrideAccess: true, context: ctx })
    updated++
  }

  const posts = new Map((await all(payload, 'posts')).map((d) => [d.slug, d]))
  for (const p of s.posts) {
    const have = posts.get(p.slug)
    if (!have) { await payload.create({ collection: 'posts', data: postToDoc(p), overrideAccess: true, context: ctx }); added++ }
    else if (mode === 'reset') { await payload.update({ collection: 'posts', id: have.id, data: postToDoc(p), overrideAccess: true, context: ctx }); updated++ }
  }
  if (mode === 'reset') for (const [slug, d] of posts) if (!s.posts.some((p) => p.slug === slug)) { await payload.delete({ collection: 'posts', id: d.id, overrideAccess: true, context: ctx }); removed++ }

  const reds = new Map((await all(payload, 'redirects')).map((d) => [d.from, d]))
  for (const r of s.redirects) {
    const have = reds.get(r.from)
    if (!have) { await payload.create({ collection: 'redirects', data: r, overrideAccess: true, context: ctx }); added++ }
    else if (mode === 'reset') { await payload.update({ collection: 'redirects', id: have.id, data: r, overrideAccess: true, context: ctx }); updated++ }
  }
  if (mode === 'reset') for (const [from, d] of reds) if (!s.redirects.some((r) => r.from === from)) { await payload.delete({ collection: 'redirects', id: d.id, overrideAccess: true, context: ctx }); removed++ }
  return { added, updated, removed }
}

export function safeHistory(h: unknown): { at: string; by: string; model: string }[] {
  try {
    const v = JSON.parse(String(h || '[]'))
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/** Media Library photos by id, as their public address (so a "Replace everywhere" reaches every page at the next build). */
export async function mediaUrls(payload: Payload): Promise<Map<string, string>> {
  const r = await payload.find({ collection: 'media', limit: 5000, depth: 0, overrideAccess: true, pagination: false })
  return new Map((r.docs as Doc[]).filter((d) => d.url).map((d) => [String(d.id), String(d.url)]))
}

/** The database as a snapshot, or null while it has no pages (an empty or new database never overwrites the repo). */
export async function exportContent(payload: Payload, base: Snapshot): Promise<Snapshot | null> {
  const docs = await all(payload, 'pages')
  if (!docs.length) return null
  const media = await mediaUrls(payload)
  const byKey = new Map(docs.map((d) => [d.key, withMedia(JSON.parse(d.model) as Page, media)]))
  // keep the repo's order of pages; new ones (none today) after
  const pages = [...base.pages.map((p) => byKey.get(p.key)).filter(Boolean) as Page[], ...[...byKey.values()].filter((p) => !base.pages.some((b) => b.key === p.key))]
  const g = (await payload.findGlobal({ slug: 'site-settings', overrideAccess: true, depth: 0 })) as Doc
  const settings = g?.model ? JSON.parse(g.model) : base.settings
  const footerValues = g?.footer ? JSON.parse(g.footer) : base.footerValues
  const posts = (await all(payload, 'posts')).map(docToPost).sort((a, b) => a.slug.localeCompare(b.slug))
  for (const p of posts) if (p.imageMedia != null && media.has(String(p.imageMedia))) p.image = media.get(String(p.imageMedia)) as string
  const redirects: Redirect[] = (await all(payload, 'redirects')).map((d) => ({ from: d.from, to: d.to, permanent: d.permanent !== false }))
    .sort((a, b) => a.from.localeCompare(b.from))
  return { pages, settings, footerValues, posts, redirects }
}

/** A photo chosen from the Media Library always shows its current file (after Replace everywhere, the new one). */
function withMedia(p: Page, media: Map<string, string>): Page {
  for (const s of p.sections) {
    for (const v of Object.values(s.fields)) {
      if (v.media != null && media.has(String(v.media))) v.src = attrUrl(media.get(String(v.media)) as string)
    }
  }
  return p
}
const attrUrl = (u: string) => u.replace(/&/g, '&amp;').replace(/"/g, '%22')
