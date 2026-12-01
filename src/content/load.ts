/** The JSON model in content/ (what the build renders when there is no database, and what the import seeds). */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import path from 'node:path'
import type { Chrome, Content, Page, Post, Redirect, Settings, TemplateDef } from '../render/types'

export function loadContent(dir = path.resolve(process.cwd(), 'content')): Content {
  const read = <T>(f: string): T => JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as T
  const pages: Page[] = readdirSync(path.join(dir, 'pages')).filter((f) => f.endsWith('.json')).sort().map((f) => read<Page>(`pages/${f}`))
  const templates: Record<string, TemplateDef> = {}
  for (const f of readdirSync(path.join(dir, 'templates')).filter((x) => x.endsWith('.json')).sort()) Object.assign(templates, read(`templates/${f}`))
  const posts: Post[] = existsSync(path.join(dir, 'posts')) ? readdirSync(path.join(dir, 'posts')).filter((f) => f.endsWith('.json')).sort().map((f) => read<Post>(`posts/${f}`)) : []
  const redirects: Redirect[] = existsSync(path.join(dir, 'redirects.json')) ? read<Redirect[]>('redirects.json') : []
  return { chrome: read<Chrome>('chrome.json'), settings: read<Settings>('site-settings.json'), pages, templates, posts, redirects }
}
