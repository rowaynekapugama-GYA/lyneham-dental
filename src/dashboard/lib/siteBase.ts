import { headers } from 'next/headers'
import { SITE } from './site'

/**
 * The website address the dashboard's "View" links open: the copy of the site this dashboard belongs to,
 * so testing on staging never sends anyone to the live site.
 *
 *   dashboard on lynehamdentalcare.com.au (or www)  -> https://lynehamdentalcare.com.au
 *   a Vercel preview (the cms branch)               -> the branch's stable address
 *   anything else (the vercel.app address, local)   -> that same address
 *
 * Google previews in the SEO panels always show the live domain; only the links change.
 */
export async function siteBase(): Promise<string> {
  const h = await headers()
  const host = (h.get('x-forwarded-host') || h.get('host') || '').split(',')[0].trim().toLowerCase()
  if (!host || host === SITE.host || host === `www.${SITE.host}`) return SITE.domain
  if (process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_BRANCH_URL) return `https://${process.env.VERCEL_BRANCH_URL}`
  const proto = (h.get('x-forwarded-proto') || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')).split(',')[0].trim()
  return `${proto}://${host}`
}
