/**
 * The public site's addresses, exactly as v1.8.0 served them on Vercel:
 *
 *   old Drupal addresses       -> one 301 (data/legacy-redirects.json)
 *   dashboard redirects        -> one 301 or 302 (Redirects screen, GYA only)
 *   /about-us                  -> 308 /about-us/   (one hop; never for /api, /admin, /cms, /.well-known or files)
 *   /about-us/                 -> serves public/about-us/index.html
 *   /about-us/index.html       -> the same page (as v1.8.0 served it; its canonical tag names /about-us/)
 *   anything else              -> the site's own 404 page, with a real 404 status (src/app/site-404)
 *
 * On the live domain (lynehamdentalcare.com.au and www, production only) the pages and the 404 page are served
 * from public/_live/, the copies with Google Tag Manager in the head (src/render/tracking.ts). Everywhere else
 * (*.vercel.app, previews, local) they come from public/ without it. /_live/ itself is never served directly.
 */
import { NextResponse, type NextRequest } from 'next/server'
import site from './generated/site-routes.json'
import legacy from '../data/legacy-redirects.json'
import { LIVE_DIR, LIVE_HOSTS } from './render/tracking'

const ROUTES = new Set<string>(site.routes)
const FILES = new Set<string>((site as { files?: string[] }).files || [])
const REDIRECTS = new Map<string, { to: string; permanent: boolean }>(
  (site.redirects as { from: string; to: string; permanent: boolean }[]).map((r) => [r.from.toLowerCase().replace(/(.)\/$/, '$1'), r]),
)
const APP = /^\/(admin|cms|api|_next)(\/|$)/
const HAS_LIVE = (site as { live?: boolean }).live === true

/**
 * The live domain, the same host test as the noindex on *.vercel.app (next.config.mjs): only a production
 * deployment answering on lynehamdentalcare.com.au or www gets the Tag Manager copies.
 */
function isLive(req: NextRequest): boolean {
  if (!HAS_LIVE || process.env.VERCEL_ENV === 'preview') return false
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').split(',')[0].trim().toLowerCase().replace(/:\d+$/, '')
  return LIVE_HOSTS.includes(host)
}

/** The file for a page: public/<route>index.html, or public/_live/<route>index.html on the live domain */
function servePage(req: NextRequest, route: string) {
  const u = req.nextUrl.clone()
  u.pathname = (isLive(req) ? '/' + LIVE_DIR : '') + route + 'index.html'
  return NextResponse.rewrite(u)
}

/**
 * The old Drupal addresses, in v1.8.0's order and matched the way Vercel matched v1.8.0's vercel.json redirects:
 * case-insensitive, with or without a trailing slash; "/news/:path(.*)" means anything under /news/.
 */
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const LEGACY = (legacy.redirects as { from: string; to: string; pattern: boolean }[]).map((r) => ({
  re: r.pattern
    ? new RegExp('^' + esc(r.from.replace(/:path\(\.\*\)$/, '')) + '.*$', 'i')
    : new RegExp('^' + esc(r.from) + (/\.[^/]*$/.test(r.from) ? '' : '/?') + '$', 'i'),
  to: r.to,
}))

export function middleware(req: NextRequest) {
  const url = req.nextUrl
  const p = url.pathname

  // Payload's own first-user screen stays closed: the first login is made on /admin/login (ALLOW_FIRST_USER)
  if (p === '/cms/create-first-user' || p.startsWith('/cms/create-first-user/')) return notFound(req)
  if (APP.test(p)) return NextResponse.next()
  if (p === '/' + LIVE_DIR || p.startsWith('/' + LIVE_DIR + '/')) return notFound(req)
  if (p.startsWith('/.well-known/')) return FILES.has(p) ? NextResponse.next() : notFound(req)

  const old = LEGACY.find((x) => x.re.test(p))
  if (old) return redirect(req, old.to, 301)

  const r = REDIRECTS.get(p.toLowerCase().replace(/(.)\/$/, '$1'))
  if (r) return redirect(req, r.to, r.permanent ? 301 : 302)

  if (/\/index\.html$/.test(p)) {
    const route = p.slice(0, -'index.html'.length)
    if (ROUTES.has(route)) return isLive(req) ? servePage(req, route) : NextResponse.next()
    return notFound(req)
  }
  // a last part with a dot in it is a file (as v1.8.0's slash rule had it): served if it exists, else the 404 page
  if (/\.[^/]*$/.test(p)) {
    if (FILES.has(p) || p.startsWith('/media/')) return NextResponse.next()
    return notFound(req)
  }
  if (!p.endsWith('/')) return redirect(req, p + '/', 308)
  if (ROUTES.has(p)) return servePage(req, p)
  return notFound(req)
}

/** A redirect that keeps the query string, as Vercel's redirects did (Next sends a same-site address as a path). */
function redirect(req: NextRequest, to: string, status: number) {
  if (/^https?:\/\//i.test(to)) return NextResponse.redirect(to, status)
  const search = to.includes('?') ? '' : req.nextUrl.search
  return NextResponse.redirect(new URL(to + search, req.nextUrl.origin), status)
}

/** The site's own 404 page, with a real 404 status, at the address the visitor typed (src/app/site-404). */
function notFound(req: NextRequest) {
  const u = req.nextUrl.clone()
  u.pathname = isLive(req) ? '/site-404/live' : '/site-404'
  u.search = ''
  return NextResponse.rewrite(u)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
}
