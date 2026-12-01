import type { Payload } from 'payload'
import { cleanHref, cleanText } from '@/cms/sanitize'
import { slugify, todayCanberra } from '@/render/util'

/** Addresses already used by pages (a post can never take one). */
const RESERVED = new Set(['', 'page', 'category', 'tag', 'feed'])

export async function postData(payload: Payload, body: Record<string, any>, current?: Record<string, any>): Promise<Record<string, unknown> | string> {
  const title = cleanText(String(body.title ?? current?.title ?? '')).replace(/\s+/g, ' ').trim()
  if (!title) return 'Please give the article a title.'
  let slug = slugify(String(body.slug || current?.slug || title))
  if (!slug || RESERVED.has(slug)) slug = slugify(title) || 'article'
  const clash = await payload.find({ collection: 'posts', where: { slug: { equals: slug } }, limit: 1, depth: 0, overrideAccess: true })
  if (clash.docs[0] && String(clash.docs[0].id) !== String(current?.id ?? '')) return 'Another article already uses that web address. Please change it.'
  const status = body.status === 'published' ? 'published' : body.status === 'draft' ? 'draft' : current?.status || 'draft'
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '')) ? String(body.date) : current?.date || todayCanberra()
  const media = body.imageMedia && typeof body.imageMedia === 'object' ? body.imageMedia.id : body.imageMedia
  return {
    title, slug, status, date,
    author: cleanText(String(body.author ?? current?.author ?? '')).trim().slice(0, 120),
    category: cleanText(String(body.category ?? current?.category ?? '')).trim().slice(0, 80),
    summary: cleanText(String(body.summary ?? current?.summary ?? '')).replace(/\s+/g, ' ').trim().slice(0, 300),
    image: cleanHref(String(body.image ?? current?.image ?? '')),
    imageMedia: media === undefined ? current?.imageMedia ?? null : media || null,
    imageAlt: cleanText(String(body.imageAlt ?? current?.imageAlt ?? '')).replace(/"/g, '&quot;').slice(0, 300),
    body: String(body.body ?? current?.body ?? ''),
    seoTitle: cleanText(String(body.seoTitle ?? current?.seoTitle ?? '')).trim().slice(0, 120),
    seoDescription: cleanText(String(body.seoDescription ?? current?.seoDescription ?? '')).replace(/\s+/g, ' ').trim().slice(0, 320),
    noindex: typeof body.noindex === 'boolean' ? body.noindex : !!current?.noindex,
    lastmod: todayCanberra(),
  }
}
