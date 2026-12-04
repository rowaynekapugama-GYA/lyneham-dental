/**
 * Pages back to HTML.
 *
 * page = head (shared, with this page's SEO and schema) + body tag + header (with this page's current link)
 *        + sections + footer (shared, editable from any page).
 *
 * With `edit` set, the same HTML gets the visual editor's marks (data-edit, data-edit-img, data-edit-href,
 * data-edit-section, data-edit-note and the shaded Site Settings chips). stripEditMarks() takes them out again,
 * and the result must equal the public page byte for byte (npm run qa:editor).
 */
import { gtmTag, validGtmId, verificationTag } from './tracking'
import type { Content, FieldValue, Page, Post, Section, TemplateDef } from './types'
import { dentistNode, siteTokens, siteTokensPlain, TOKEN_LABELS } from './settings'
import { abs, attr, esc, ORIGIN, plainText, pyJson1, unescapeHtml } from './util'
import { articleFeedHtml, articleNode, livePosts, postMain } from './posts'

export interface EditCtx {
  on: boolean
  /** false: only the footer is editable (the dashboard's "Header, menu and footer") */
  sections?: boolean
}

export interface RenderCtx {
  content: Content
  tokens: Record<string, string>
  plainTokens: Record<string, string>
  media: Map<string, string>
  edit?: EditCtx
  /** true: the live-domain copy, with Tag Manager in the head (never in the dashboard) */
  tracking?: boolean
}

export function makeCtx(content: Content, opts: { edit?: boolean; editSections?: boolean; media?: Map<string, string>; tracking?: boolean } = {}): RenderCtx {
  return {
    content,
    tokens: siteTokens(content.settings),
    plainTokens: siteTokensPlain(content.settings),
    media: opts.media || new Map(),
    edit: opts.edit ? { on: true, sections: opts.editSections !== false } : undefined,
    tracking: !!opts.tracking && !opts.edit,
  }
}

// ------------------------------------------------------------------ edit marks
const A = (s: string) => esc(s)

/**
 * Marks for the visual editor. Wording placeholders that fill a whole element get the attributes on that
 * element; any other wording is wrapped in <span data-edit-wrap>. Photos and links get attributes on their tag.
 */
export function markEditable(html: string, ns: string, def: { label: string; fields: Record<string, { type: string }> }, note?: string): string {
  const inserts: { at: number; text: string }[] = []
  const wraps: { start: number; end: number; open: string }[] = []
  const re = /\{\{(f\d+(?:~\d+)?)(?:\.(src|alt|href|srcset))?\}\}/g
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    const [ph, key, prop] = m
    const type = def.fields?.[key.split('~')[0]]?.type
    if (!type) continue
    const id = A(`${ns}|${key}`)
    if (!prop && (type === 'text' || type === 'rich')) {
      const gt = html.lastIndexOf('>', m.index)
      const lt = html.lastIndexOf('<', gt)
      const after = html.slice(m.index + ph.length)
      const opensHere = gt === m.index - 1 && html[lt + 1] !== '/' && html[gt - 1] !== '/'
      const tag = opensHere ? /^<([a-zA-Z0-9]+)/.exec(html.slice(lt))?.[1] : null
      if (tag && after.startsWith(`</${tag}>`) && !['a', 'button', 'summary', 'option', 'label'].includes(tag.toLowerCase())) {
        inserts.push({ at: gt, text: ` data-edit="${id}" data-edit-type="${type}"` })
      } else {
        wraps.push({ start: m.index, end: m.index + ph.length, open: `<span data-edit-wrap data-edit="${id}" data-edit-type="${type}">` })
      }
    } else if (prop === 'src' || prop === 'href') {
      const gt = html.indexOf('>', m.index)
      if (gt > 0) inserts.push({ at: gt, text: prop === 'src' ? ` data-edit-img="${id}"` : ` data-edit-href="${id}"` })
    }
  }
  const first = html.search(/<[a-zA-Z]/)
  if (first >= 0) {
    const gt = html.indexOf('>', first)
    if (gt > 0) inserts.push({ at: gt, text: ` data-edit-section="${A(ns)}" data-edit-label="${A(def.label)}"${note ? ` data-edit-note="${A(note)}"` : ''}` })
  }
  const all: { at: number; text: string }[] = [...inserts]
  for (const w of wraps) {
    all.push({ at: w.end, text: '</span>' })
    all.push({ at: w.start, text: w.open })
  }
  let out = html
  for (const ins of all.sort((x, y) => y.at - x.at)) {
    const at = ins.text.startsWith(' ') && out[ins.at - 1] === '/' ? ins.at - 1 : ins.at
    out = out.slice(0, at) + ins.text + out.slice(at)
  }
  return out
}

/** Takes every edit mark out again (what the editor shows, minus the editing aids, is the public page). */
export function stripEditMarks(html: string): string {
  let out = html
  // chips go back to their words
  out = out.replace(/<span class="ldc-chip" contenteditable="false" data-token="[a-zA-Z]+" data-edit-note="settings" title="[^"]*">((?:(?!<\/span>)[\s\S])*)<\/span>/g, '$1')
  out = out.replace(/<span data-edit-wrap data-edit="[^"]*" data-edit-type="[a-z]+">((?:(?!<span data-edit-wrap)[\s\S])*?)<\/span>/g, '$1')
  out = out.replace(/ data-edit(?:-[a-z]+)?="[^"]*"/g, '')
  // the editor's own script and data
  out = out.replace(/<script id="ldc-edit-data"[\s\S]*?<\/script>\n?<script src="\/admin-assets\/page-edit\.js[^"]*"><\/script>\n?/, '')
  return out
}

// ------------------------------------------------------------------ tokens
const TOKEN_RE = /\{\{site:([a-zA-Z]+)\}\}/g

/** Practice details in the page. In edit mode, those in visible wording become shaded chips. */
export function fillTokens(html: string, ctx: RenderCtx): string {
  if (!ctx.edit?.on) return html.replace(TOKEN_RE, (m, k: string) => ctx.tokens[k] ?? m)
  // chips only where the token is in text, never inside a tag or a <title>/<script>
  let out = ''
  let i = 0
  let inTag = false
  let raw = ''
  while (i < html.length) {
    if (raw) {
      const end = html.indexOf(`</${raw}`, i)
      const stop = end < 0 ? html.length : end
      out += html.slice(i, stop).replace(TOKEN_RE, (m, k: string) => ctx.tokens[k] ?? m)
      i = stop
      raw = ''
      continue
    }
    const ch = html[i]
    if (!inTag && ch === '<') {
      inTag = true
      const tm = /^<([a-zA-Z]+)/.exec(html.slice(i, i + 12))
      if (tm && ['script', 'style', 'title', 'textarea'].includes(tm[1].toLowerCase())) {
        const close = html.indexOf('>', i)
        out += html.slice(i, close + 1).replace(TOKEN_RE, (m, k: string) => ctx.tokens[k] ?? m)
        i = close + 1
        inTag = false
        raw = tm[1].toLowerCase()
        continue
      }
    }
    if (inTag) {
      const close = html.indexOf('>', i)
      const stop = close < 0 ? html.length : close + 1
      out += html.slice(i, stop).replace(TOKEN_RE, (m, k: string) => ctx.tokens[k] ?? m)
      i = stop
      inTag = false
      continue
    }
    const next = html.indexOf('<', i)
    const stop = next < 0 ? html.length : next
    out += html.slice(i, stop).replace(TOKEN_RE, (m, k: string) => {
      const v = ctx.tokens[k]
      if (v === undefined) return m
      return `<span class="ldc-chip" contenteditable="false" data-token="${k}" data-edit-note="settings" title="${esc(TOKEN_LABELS[k] || 'Practice detail')}: change it in Site Settings">${v}</span>`
    })
    i = stop
  }
  return out
}

/** Practice details inside plain text (SEO wording). */
export function resolvePlain(s: string, ctx: RenderCtx): string {
  return String(s ?? '').replace(TOKEN_RE, (m, k: string) => ctx.plainTokens[k] ?? m)
}

// ------------------------------------------------------------------ sections
function valueOf(v: FieldValue | undefined, prop: string, ctx: RenderCtx): string {
  if (!v) return ''
  if (prop === 'src' && v.media != null && ctx.media.has(String(v.media))) return attr(ctx.media.get(String(v.media)) as string)
  const x = (v as Record<string, unknown>)[prop]
  return x == null ? '' : String(x)
}

export function fillTemplate(html: string, values: Record<string, FieldValue>, ctx: RenderCtx): string {
  return html.replace(/\{\{(f\d+(?:~\d+)?)(?:\.(src|alt|href|srcset))?\}\}/g, (_m, key: string, prop?: string) => valueOf(values[key], prop || 'value', ctx))
}

/** The items of a list in their saved order ("2", "1", "3~1"). Unknown items are skipped. */
export function listOrder(tpl: TemplateDef, sec: Section, lid: string): string[] {
  const all = Object.keys(tpl.lists?.[lid]?.items || {})
  const saved = sec.lists?.[lid]
  if (!saved) return all
  return saved.filter((id) => all.includes(id.split('~')[0]))
}

/** The section's HTML with each {{#Ln}} replaced by its items, in order; a copy's placeholders get its suffix. */
export function expandLists(tpl: TemplateDef, sec: Section, edit = false): string {
  if (!tpl.lists) return tpl.html
  return tpl.html.replace(/\{\{#(L\d+)\}\}/g, (_m, lid: string) => {
    const list = tpl.lists![lid]
    const order = listOrder(tpl, sec, lid)
    return order.map((id, i) => {
      const [orig, copy] = id.split('~')
      let html = list.items[orig]
      if (copy) html = html.replace(/\{\{(f\d+)((?:\.[a-z]+)?)\}\}/g, `{{$1~${copy}$2}}`)
      if (edit) {
        const gt = html.indexOf('>')
        const at = html[gt - 1] === '/' ? gt - 1 : gt
        html = html.slice(0, at) + ` data-edit-item="${A(`${sec.sectionId}|${lid}|${id}`)}"` + html.slice(at)
      }
      const sep = i === 0 ? '' : list.seps[Math.min(i, list.seps.length) - 1] ?? ''
      return sep + html
    }).join('')
  })
}

export function renderSection(sec: Section, tpl: TemplateDef, ctx: RenderCtx): string {
  if (tpl.block === 'articleFeed') {
    const posts = livePosts(ctx.content.posts)
    if (posts.length) {
      const feed = articleFeedHtml(posts, ctx)
      return ctx.edit?.on && ctx.edit.sections !== false ? feed.replace('<section ', `<section data-edit-section="${A(sec.sectionId)}" data-edit-label="${A(tpl.label)}" data-edit-note="posts" `) : feed
    }
  }
  const marks = !!ctx.edit?.on && ctx.edit.sections !== false
  const raw = expandLists(tpl, sec, marks)
  const html = marks ? markEditable(raw, sec.sectionId, tpl) : raw
  return fillTemplate(html, sec.fields, ctx)
}

export function renderMain(page: Page, ctx: RenderCtx): string {
  let out = ''
  for (const s of page.sections) {
    if (s.hidden) continue
    const tpl = ctx.content.templates[s.template]
    if (!tpl) throw new Error(`Unknown section template ${s.template}`)
    out += s.before + renderSection(s, tpl, ctx)
  }
  return out + page.mainTail
}

// ------------------------------------------------------------------ schema
/** FAQ wording for the schema: tags out, entities decoded, line breaks as spaces, ends trimmed (as the approved pages). */
function faqText(s: string): string {
  return unescapeHtml(s.replace(/<[^>]+>/g, '').replace(/\s*\n\s*/g, ' ')).trim()
}

export function faqNode(mainHtml: string): Record<string, unknown> | null {
  const items = [...mainHtml.matchAll(/<summary>([\s\S]*?)<span class="chev">[\s\S]*?<\/summary><div class="faq-a">([\s\S]*?)<\/div><\/details>/g)]
  if (!items.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({
      '@type': 'Question',
      name: faqText(it[1]),
      acceptedAnswer: { '@type': 'Answer', text: faqText(it[2]) },
    })),
  }
}

export function breadcrumbNode(mainHtml: string, canonical: string): Record<string, unknown> | null {
  const m = /<ol class="crumbs">([\s\S]*?)<\/ol>/.exec(mainHtml)
  if (!m) return null
  const items = [...m[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((li, i) => {
    const a = /href="([^"]+)"/.exec(li[1])
    return { '@type': 'ListItem', position: i + 1, name: unescapeHtml(li[1].replace(/<[^>]+>/g, '')).trim(), item: a ? ORIGIN + unescapeHtml(a[1]) : canonical }
  })
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items }
}

function ld(obj: Record<string, unknown>): string {
  return `<script type="application/ld+json">\n${pyJson1(obj)}\n</script>\n`
}

// ------------------------------------------------------------------ the whole page
export interface SeoValues {
  title: string
  description: string
  canonical: string
  ogImage: string
  robots: string
}

export function seoFor(page: Page, ctx: RenderCtx): SeoValues {
  const d = ctx.content.settings.seoDefaults
  const url = ORIGIN + (page.route ?? '/404/')
  const og = page.seo.ogImageMedia != null && ctx.media.has(String(page.seo.ogImageMedia))
    ? ctx.media.get(String(page.seo.ogImageMedia)) as string
    : page.seo.ogImage || (d.ogImageMedia != null && ctx.media.has(String(d.ogImageMedia)) ? ctx.media.get(String(d.ogImageMedia)) as string : d.ogImage)
  const robots = page.seo.robots || (page.seo.noindex || ctx.content.settings.hideFromGoogle ? 'noindex, follow' : '')
  return {
    title: resolvePlain(page.seo.metaTitle, ctx),
    description: resolvePlain(page.seo.metaDescription, ctx),
    canonical: page.seo.canonical || url,
    ogImage: abs(og),
    robots,
  }
}

export function headHtml(seo: SeoValues, extra: string, schema: string, ctx: RenderCtx): string {
  const ch = ctx.content.chrome
  const gtm = ctx.tracking ? validGtmId(ctx.content.settings.tracking?.gtmId) : ''
  // right after the charset and viewport tags: Tag Manager (live domain only), then the Search Console tag
  return ch.headTop + (gtm ? gtmTag(gtm) : '') + verificationTag() +
    `<title>${seo.title.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>\n` +
    `<meta name="description" content="${esc(seo.description)}">\n` +
    (seo.robots ? `<meta name="robots" content="${esc(seo.robots)}">\n` : '') +
    `<link rel="canonical" href="${esc(seo.canonical)}">\n<meta property="og:type" content="website">\n` +
    `<meta property="og:title" content="${esc(seo.title)}">\n<meta property="og:description" content="${esc(seo.description)}">\n` +
    `<meta property="og:url" content="${esc(seo.canonical)}">\n<meta property="og:image" content="${esc(seo.ogImage)}">\n` +
    ch.headRest + extra + schema + '</head>\n'
}

export function footerHtml(ctx: RenderCtx): string {
  const f = ctx.content.chrome.footer
  const html = ctx.edit?.on ? markEditable(f.html, 'footer', f) : f.html
  return fillTemplate(html, f.values, ctx)
}

export function preHtml(navCurrent: string, ctx: RenderCtx): string {
  let pre = ctx.content.chrome.pre
  if (navCurrent) {
    const at = pre.indexOf(navCurrent)
    if (at >= 0) pre = pre.slice(0, at + navCurrent.length) + ' aria-current="page"' + pre.slice(at + navCurrent.length)
  }
  if (ctx.edit?.on) pre = pre.replace('<header ', '<header data-edit-note="menu" ').replace('<a class="skip" ', '<a class="skip" data-edit-note="menu" ')
  return pre
}

export function postHtml(over: { lead?: string; mid?: string }, tail: string, ctx: RenderCtx): string {
  const ch = ctx.content.chrome
  return (over.lead ?? ch.postBefore) + footerHtml(ctx) + (over.mid ?? ch.postMid) + ch.postAfter + tail
}

export function renderPage(page: Page, ctx: RenderCtx): string {
  const seo = seoFor(page, ctx)
  const main = renderMain(page, ctx)
  // the schema is worked out from the page as visitors see it (edit marks and chips are never in it)
  const publicMain = ctx.edit?.on ? fillTokens(renderMain(page, { ...ctx, edit: undefined }), { ...ctx, edit: undefined }) : fillTokens(main, ctx)
  let schema = ''
  if (page.schema.dentist) schema += ld(dentistNode(ctx.content.settings))
  if (page.schema.faq) {
    const f = faqNode(publicMain)
    if (f) schema += ld(f)
  }
  if (page.schema.breadcrumb) {
    const b = breadcrumbNode(publicMain, seo.canonical)
    if (b) schema += ld(b)
  }
  const body = page.bodyTag + preHtml(page.navCurrent, ctx) + main + postHtml(page.postOverrides || {}, page.tail, ctx)
  return headHtml(seo, page.headExtra, schema, { ...ctx, edit: undefined }) + fillTokens(body, ctx)
}

export function renderPostPage(p: Post, ctx: RenderCtx): string {
  const url = ORIGIN + `/blog/${p.slug}/`
  const seo: SeoValues = {
    title: resolvePlain(p.seo.metaTitle || `${unescapeHtml(p.title)} | Lyneham Dental Care`, ctx),
    description: resolvePlain(p.seo.metaDescription || p.summary, ctx),
    canonical: url,
    ogImage: abs(p.imageMedia != null && ctx.media.has(String(p.imageMedia)) ? ctx.media.get(String(p.imageMedia)) as string : p.image || ctx.content.settings.seoDefaults.ogImage),
    robots: p.seo.noindex || ctx.content.settings.hideFromGoogle ? 'noindex, follow' : '',
  }
  const main = postMain(p, ctx)
  const crumbs = breadcrumbNode(main, url)
  const schema = ld(articleNode(p, url, seo.ogImage, ctx)) + (crumbs ? ld(crumbs) : '')
  // an article sits in the blog: the same body tag and current menu link as /blog/
  const blog = ctx.content.pages.find((x) => x.route === '/blog/')
  const body = (blog?.bodyTag || '<body>') + preHtml(blog?.navCurrent || '', ctx) + main + postHtml({}, '', ctx)
  return headHtml(seo, '', schema, { ...ctx, edit: undefined }) + fillTokens(body, ctx)
}

export function sectionsOf(page: Page): Section[] {
  return page.sections
}
