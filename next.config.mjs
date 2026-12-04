import { readFileSync } from 'node:fs'
import { withPayload } from '@payloadcms/next/withPayload'

/**
 * Routing for the static public site, the dashboard (/admin) and Payload (/cms, GYA only).
 *
 * Every address goes through src/middleware.ts, in v1.8.0's order: the old Drupal addresses (one 301), the
 * dashboard's redirects, one 308 that adds the trailing slash, then the page or the site's 404 page.
 * /api, /admin, /cms and /.well-known are never given a trailing slash. Headers below are as v1.8.0's vercel.json.
 */
const { publicCsp } = JSON.parse(readFileSync(new URL('./data/headers.json', import.meta.url), 'utf8'))

/** The dashboard and Payload's own screens: their scripts, Blob photos and the page editor's frame. Never the public CSP loosened. */
const dashboardCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.public.blob.vercel-storage.com https://blob.vercel-storage.com https://vercel.com",
  "frame-src 'self' https://bookings.zavy360.com https://www.google.com https://maps.google.com",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'",
].join('; ')

const common = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  skipTrailingSlashRedirect: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  // the dashboard reads the page templates and the approved content from content/ at run time
  outputFileTracingIncludes: {
    '/admin/**/*': ['./content/**/*'],
    '/api/dashboard/**/*': ['./content/**/*'],
    '/site-404': ['./public/404.html'],
    '/site-404/live': ['./public/404.html', './public/_live/404.html'],
  },
  async headers() {
    return [
      { source: '/:path*', headers: common },
      { source: '/((?!admin|cms|api|_next).*)', headers: [{ key: 'Content-Security-Policy', value: publicCsp }] },
      { source: '/admin', headers: [{ key: 'Content-Security-Policy', value: dashboardCsp }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/admin/:path*', headers: [{ key: 'Content-Security-Policy', value: dashboardCsp }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/cms/:path*', headers: [{ key: 'Content-Security-Policy', value: dashboardCsp }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/api/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/:path*', has: [{ type: 'host', value: '(?<sub>.*)\\.vercel\\.app' }], headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/(styles\\.css|main\\.js)', headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }] },
      { source: '/images/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, must-revalidate' }] },
    ]
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
