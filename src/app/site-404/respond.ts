/**
 * The site's own 404 page with a real 404 status. The middleware sends every address that is not a page or a
 * file here (a rewrite: the visitor's address stays as typed): /site-404 reads public/404.html, and on the live
 * domain /site-404/live reads public/_live/404.html (the copy with Tag Manager). Both written by the build.
 */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const cache = new Map<string, string>()

async function body(live: boolean): Promise<string> {
  const key = live ? 'live' : 'default'
  let page = cache.get(key)
  if (page === undefined) {
    const livePath = path.join(process.cwd(), 'public', '_live', '404.html')
    const file = live && existsSync(livePath) ? livePath : path.join(process.cwd(), 'public', '404.html')
    page = await readFile(file, 'utf8')
    cache.set(key, page)
  }
  return page
}

export const respond404 = async (live: boolean, head = false) =>
  new Response(head ? null : await body(live), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' } })
