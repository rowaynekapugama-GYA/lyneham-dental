/**
 * The site's own 404 page with a real 404 status. The middleware sends every address that is not a page or a
 * file here (a rewrite: the visitor's address stays as typed). Reads public/404.html, written by the build.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const dynamic = 'force-static'

let page: string | null = null

async function body(): Promise<string> {
  if (page === null) page = await readFile(path.join(process.cwd(), 'public', '404.html'), 'utf8')
  return page
}

const respond = async (head = false) =>
  new Response(head ? null : await body(), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' } })

export const GET = () => respond()
export const HEAD = () => respond(true)
