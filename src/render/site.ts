/** The whole public site, as a map of file path (relative to public/) to contents. */
import type { Content } from './types'
import { makeCtx, renderPage, renderPostPage } from './page'
import { livePosts, postUrl } from './posts'
import { LIVE_DIR, validGtmId } from './tracking'
import { ORIGIN } from './util'

/** Where a page is written: /about-us/ -> about-us/index.html, the 404 page -> 404.html */
export const fileFor = (route: string | null) => (route === null ? '404.html' : route === '/' ? 'index.html' : route.replace(/^\//, '') + 'index.html')

/** The order of the approved sitemap; anything new goes after it. */
const SITEMAP_ORDER = ['/', '/about-us/', '/blog/', '/book-online/', '/contact/', '/dentist-ainslie/', '/dentist-braddon/', '/dentist-dickson/',
  '/dentist-downer/', '/dentist-oconnor/', '/dentist-watson/', '/fees-and-payment-options/', '/our-team/', '/patient-information/',
  '/privacy-policy/', '/services/', '/our-team/dr-hung-ting-lin/', '/our-team/dr-kaitlyn-beers/', '/our-team/dr-patrick-huang/',
  '/our-team/dr-teresa-viengkhou/', '/services/cosmetic/', '/services/general/', '/services/preventative/', '/services/restorative/',
  '/services/cosmetic/teeth-whitening/', '/services/cosmetic/veneers/', '/services/cosmetic/clear-aligners/']

/** Is /blog/ (and so on) kept out of Google? The blog index is, until it has a published post. */
export function blogIsEmpty(content: Content): boolean {
  return livePosts(content.posts).length === 0
}

/** The blog index is noindex, follow (and out of the sitemap) while it has no published post. */
export function withBlogState(content: Content): Content {
  if (!blogIsEmpty(content)) return content
  return {
    ...content,
    pages: content.pages.map((p) => (p.route === '/blog/' && !p.seo.robots ? { ...p, seo: { ...p.seo, robots: 'noindex, follow' } } : p)),
  }
}

export function sitemapXml(content: Content): string {
  const rows: { url: string; lastmod: string; order: number }[] = []
  const order = (u: string) => {
    const i = SITEMAP_ORDER.indexOf(u)
    return i < 0 ? 1000 + rows.length : i
  }
  if (!content.settings.hideFromGoogle) {
    for (const pg of content.pages) {
      if (!pg.route || pg.seo.noindex || pg.seo.robots) continue
      rows.push({ url: pg.route, lastmod: pg.lastmod || '', order: order(pg.route) })
    }
    for (const p of livePosts(content.posts)) {
      if (p.seo.noindex) continue
      rows.push({ url: postUrl(p), lastmod: p.lastmod || p.date, order: 2000 + rows.length })
    }
  }
  rows.sort((a, b) => a.order - b.order)
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    rows.map((r) => `  <url><loc>${ORIGIN}${r.url}</loc><lastmod>${r.lastmod}</lastmod></url>`).join('\n') + '\n</urlset>\n'
}

export function robotsTxt(content: Content): string {
  if (content.settings.hideFromGoogle) return `User-agent: *\nDisallow: /\n`
  return `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin/\nDisallow: /cms/\n\nSitemap: ${ORIGIN}/sitemap.xml\n`
}

/** main.js with the phone number from Site Settings. (Tag Manager is in the head of the live-domain pages, not here.) */
export function mainJs(source: string, content: Content): string {
  const phone = String(content.settings.phone || '').replace(/[^\d +()]/g, '')
  return source
    .replace(/PHONE: '[^']*',/, `PHONE: '${phone}',`)
    .replace(/TEL: 'tel:[^']*',/, `TEL: 'tel:${phone.replace(/[^\d+]/g, '')}',`)
}

/** Is there a valid Tag Manager container in Site Settings (so the live-domain copies are written)? */
export const hasLiveCopies = (content: Content) => validGtmId(content.settings.tracking?.gtmId) !== ''

/**
 * Every page twice when Site Settings has a Tag Manager container: public/<page> (previews, *.vercel.app) and
 * public/_live/<page> (lynehamdentalcare.com.au, with Tag Manager in the head). See src/render/tracking.ts.
 */
export function renderSite(input: Content, opts: { media?: Map<string, string>; mainJsSource?: string } = {}): Map<string, string> {
  const content = withBlogState(input)
  const out = new Map<string, string>()
  const variants: [string, boolean][] = hasLiveCopies(content) ? [['', false], [LIVE_DIR + '/', true]] : [['', false]]
  for (const [dir, tracking] of variants) {
    const ctx = makeCtx(content, { media: opts.media, tracking })
    for (const pg of content.pages) out.set(dir + fileFor(pg.route), renderPage(pg, ctx))
    for (const p of livePosts(content.posts)) out.set(`${dir}blog/${p.slug}/index.html`, renderPostPage(p, ctx))
  }
  out.set('sitemap.xml', sitemapXml(content))
  out.set('robots.txt', robotsTxt(content))
  if (opts.mainJsSource) out.set('main.js', mainJs(opts.mainJsSource, content))
  return out
}

/** Every public page address, for the middleware's 404 decision. */
export function siteRoutes(input: Content): string[] {
  const urls = new Set<string>()
  for (const pg of input.pages) if (pg.route) urls.add(pg.route)
  for (const p of livePosts(input.posts)) urls.add(postUrl(p))
  return [...urls].sort()
}
