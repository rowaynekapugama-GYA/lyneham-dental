/**
 * The content/ folder as the dashboard's database sees it: what Import reads, and what the build's pull writes.
 * Files are written exactly as the extractor wrote them (two-space JSON and a final new line), so a pull of
 * unchanged content gives back the repo's files byte for byte.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Chrome, Page, Post, Redirect, Settings } from '../../render/types'

export const CONTENT_DIR = path.resolve(process.cwd(), 'content')

export const toFile = (obj: unknown) => JSON.stringify(obj, null, 2) + '\n'

export interface Snapshot {
  pages: Page[]
  settings: Settings
  footerValues: Chrome['footer']['values']
  posts: Post[]
  redirects: Redirect[]
}

export function readSnapshot(dir = CONTENT_DIR): Snapshot {
  const read = <T>(f: string): T => JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as T
  const pages = readdirSync(path.join(dir, 'pages')).filter((f) => f.endsWith('.json')).sort().map((f) => read<Page>(`pages/${f}`))
  const posts = existsSync(path.join(dir, 'posts'))
    ? readdirSync(path.join(dir, 'posts')).filter((f) => f.endsWith('.json')).sort().map((f) => read<Post>(`posts/${f}`))
    : []
  const redirects = existsSync(path.join(dir, 'redirects.json')) ? read<Redirect[]>('redirects.json') : []
  return { pages, settings: read<Settings>('site-settings.json'), footerValues: read<Chrome>('chrome.json').footer.values, posts, redirects }
}

/** Writes a snapshot over content/ (pages, settings, the footer's values, posts and redirects). Templates are never touched. */
export function writeSnapshot(s: Snapshot, dir = CONTENT_DIR): void {
  const write = (f: string, obj: unknown) => {
    const p = path.join(dir, f)
    mkdirSync(path.dirname(p), { recursive: true })
    const text = toFile(obj)
    if (!existsSync(p) || readFileSync(p, 'utf8') !== text) writeFileSync(p, text)
  }
  const keep = new Set(s.pages.map((p) => `${p.key}.json`))
  for (const f of readdirSync(path.join(dir, 'pages'))) if (f.endsWith('.json') && !keep.has(f)) rmSync(path.join(dir, 'pages', f))
  for (const p of s.pages) write(`pages/${p.key}.json`, p)
  write('site-settings.json', s.settings)
  const chrome = JSON.parse(readFileSync(path.join(dir, 'chrome.json'), 'utf8')) as Chrome
  chrome.footer.values = s.footerValues
  write('chrome.json', chrome)
  rmSync(path.join(dir, 'posts'), { recursive: true, force: true })
  for (const p of s.posts) write(`posts/${p.slug}.json`, p)
  if (s.redirects.length) write('redirects.json', s.redirects)
  else rmSync(path.join(dir, 'redirects.json'), { force: true })
}
