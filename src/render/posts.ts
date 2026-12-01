/**
 * Blog posts. Until the first post is published, /blog/ shows the approved "Articles are on the way" box, is
 * noindex and stays out of the sitemap. Publishing a post adds its card to /blog/, its page at /blog/<slug>/,
 * Article schema, and both addresses to the sitemap; the noindex on /blog/ goes.
 */
import type { Post } from './types'
import type { RenderCtx } from './page'
import { abs, attr, auDate, esc, ORIGIN, unescapeHtml } from './util'

export const livePosts = (posts: Post[]): Post[] =>
  (posts || []).filter((p) => p.status === 'published' && p.slug && p.title).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

export const postUrl = (p: Post) => `/blog/${p.slug}/`

function img(p: Post, ctx: RenderCtx): string {
  if (p.imageMedia != null && ctx.media.has(String(p.imageMedia))) return ctx.media.get(String(p.imageMedia)) as string
  return p.image || ''
}

const ICON_ARROW = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'

export function articleFeedHtml(posts: Post[], ctx: RenderCtx): string {
  const cards = posts.map((p) => {
    const src = img(p, ctx)
    return `<a class="news-card post-card rv" href="${postUrl(p)}">` +
      (src ? `<span class="post-img"><img src="${attr(src)}" alt="${attr(p.imageAlt || '')}" width="800" height="500" loading="lazy" decoding="async"></span>` : '') +
      `<span class="post-body"><time datetime="${esc(p.date)}">${esc(auDate(p.date))}</time><h3>${p.title}</h3>` +
      (p.summary ? `<p>${esc(p.summary)}</p>` : '') +
      `<span class="text-link">Read the article${ICON_ARROW}</span></span></a>`
  }).join('')
  return `<section class="blk" data-block="articleFeed"><div class="container"><div class="news-grid">${cards}</div></div></section>`
}

const CRUMB = (p: Post) => `<nav aria-label="Breadcrumb"><ol class="crumbs"><li><a href="/">Home</a></li><li><a href="/blog/">Blog</a></li><li aria-current="page">${p.title}</li></ol></nav>`

export function postMain(p: Post, ctx: RenderCtx): string {
  const src = img(p, ctx)
  const eyebrow = [p.category, auDate(p.date)].filter(Boolean).map((x) => esc(x)).join(' · ')
  return '\n<section class="blk blk-page-hero" data-block="pageHero">\n  <div class="container"><div class="page-hero-grid no-media">\n    <div class="rv">\n      ' +
    CRUMB(p) + '\n' +
    `      <p class="eyebrow">${eyebrow}</p>\n      <h1>${p.title}</h1>\n` +
    (p.summary ? `      <p class="lead">${esc(p.summary)}</p>\n` : '') +
    '    </div>\n  </div></div>\n</section>' +
    '<section class="blk" data-block="article"><div class="container"><article class="post-article">' +
    (src ? `<figure class="post-feature"><img src="${attr(src)}" alt="${attr(p.imageAlt || '')}" width="1600" height="900" decoding="async"></figure>` : '') +
    `<p class="post-byline">By ${esc(p.author || 'Lyneham Dental Care')}</p>` +
    `<div class="prose">${p.body}</div>` +
    '<p class="disclaimer">The information in this article is general in nature and is not a substitute for personalised advice from a registered dental practitioner.</p>' +
    '<div class="book-pair post-actions"><a class="btn" data-book href="/book-online/">Book an appointment</a><a class="text-link" href="/blog/">More articles</a></div>' +
    '</article></div></section>\n'
}

export function articleNode(p: Post, url: string, image: string, ctx: RenderCtx): Record<string, unknown> {
  const s = ctx.content.settings
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: unescapeHtml(p.title.replace(/<[^>]+>/g, '')),
    description: p.summary || undefined,
    datePublished: p.date,
    dateModified: p.lastmod || p.date,
    author: p.author && p.author !== s.practiceName ? { '@type': 'Person', name: p.author } : { '@type': 'Organization', name: s.practiceName, url: ORIGIN + '/' },
    publisher: { '@type': 'Organization', name: s.practiceName, logo: { '@type': 'ImageObject', url: abs(s.logo) } },
    image: image || undefined,
    mainEntityOfPage: url,
  }
}
