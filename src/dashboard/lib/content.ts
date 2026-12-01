/**
 * The content the dashboard works with: the HTML templates and the page shell from the repo (they never change
 * in the dashboard), with everything that can be edited (pages, practice details, the footer, posts, redirects)
 * from the database, falling back to the repo's files for anything not imported yet.
 */
import path from 'node:path'
import type { Payload } from 'payload'
import { loadContent } from '../../content/load'
import type { Content, Page } from '../../render/types'
import { readSnapshot } from '../../cms/sync/files'
import { docToPost } from '../../cms/sync/db'

const CONTENT = path.resolve(process.cwd(), 'content')

export function repoContent(): Content {
  return loadContent(CONTENT)
}

export async function liveContent(payload: Payload): Promise<Content> {
  const base = repoContent()
  const [pages, g, posts, reds] = await Promise.all([
    payload.find({ collection: 'pages', limit: 1000, depth: 0, overrideAccess: true, pagination: false }),
    payload.findGlobal({ slug: 'site-settings', overrideAccess: true, depth: 0 }) as Promise<Record<string, any>>,
    payload.find({ collection: 'posts', limit: 1000, depth: 0, overrideAccess: true, pagination: false }),
    payload.find({ collection: 'redirects', limit: 1000, depth: 0, overrideAccess: true, pagination: false }),
  ])
  const byKey = new Map((pages.docs as any[]).map((d) => [d.key, JSON.parse(d.model) as Page]))
  return {
    ...base,
    pages: base.pages.map((p) => byKey.get(p.key) || p),
    settings: g?.model ? JSON.parse(g.model) : base.settings,
    chrome: g?.footer ? { ...base.chrome, footer: { ...base.chrome.footer, values: JSON.parse(g.footer) } } : base.chrome,
    posts: (posts.docs as any[]).map(docToPost),
    redirects: (reds.docs as any[]).map((d) => ({ from: d.from, to: d.to, permanent: d.permanent !== false })),
  }
}

export { readSnapshot }
