/**
 * Search Console verification and Google Tag Manager, in the head of every public page (v2.0.3).
 *
 * - The verification tag is on every page, every host: Google checks the home page on the live domain.
 * - Tag Manager loads only on the live domain. The build writes each page twice: public/<page> without it
 *   (previews, *.vercel.app, local) and public/_live/<page> with it; src/middleware.ts serves the _live copy
 *   when the host is lynehamdentalcare.com.au (the same host test as the vercel.app noindex). The dashboard,
 *   /cms and the page editor's preview never get it. The container ID comes from Site Settings (GYA only).
 * Both snippets are exactly as supplied by GYA.
 */

/** GYA's Search Console verification for https://lynehamdentalcare.com.au/ (HTML tag method). */
export const SEARCH_CONSOLE_VERIFICATION = 'lQCciz6QAfYAAVjIkuQhmOyPQXGXdO7mjSRDaQ5S_9M'

export const verificationTag = () => `<meta name="google-site-verification" content="${SEARCH_CONSOLE_VERIFICATION}" />\n`

export const validGtmId = (id: unknown): string => {
  const s = String(id ?? '').trim().toUpperCase()
  return /^GTM-[A-Z0-9]+$/.test(s) ? s : ''
}

/** Google's current Google tag install snippet for a Tag Manager container. */
export const gtmTag = (id: string) =>
  `<script async src="https://www.googletagmanager.com/gtm.js?id=${id}"></script>\n` +
  '<script>\n' +
  '  window.dataLayer = window.dataLayer || [];\n' +
  '  function gtag(){dataLayer.push(arguments);}\n' +
  "  gtag('js', new Date());\n" +
  '</script>\n'

/** The live domain (and www), where Tag Manager runs. */
export const LIVE_HOSTS = ['lynehamdentalcare.com.au', 'www.lynehamdentalcare.com.au']

/** Folder under public/ holding the live-domain copies of the pages (with Tag Manager). */
export const LIVE_DIR = '_live'
