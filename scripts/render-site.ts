/**
 * npm run render: content/ (pulled from the dashboard's database at build time, or as committed) to the public
 * site in public/ (every page as <address>/index.html, the 404 page, sitemap.xml, robots.txt, main.js),
 * plus src/generated/site-routes.json for the middleware.
 */
import { mkdirSync, readdirSync, rmSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { loadContent } from '../src/content/load'
import { hasLiveCopies, renderSite, siteRoutes } from '../src/render/site'
import { LIVE_DIR } from '../src/render/tracking'

const root = process.cwd()
const content = loadContent()
// a previous render's live-domain copies go first, so a page removed in the dashboard (or an emptied
// Tag Manager field) leaves nothing behind
rmSync(path.join(root, 'public', LIVE_DIR), { recursive: true, force: true })
const files = renderSite(content, { mainJsSource: readFileSync(path.join(root, 'src/site/main.js'), 'utf8') })
for (const [rel, body] of files) {
  const out = path.join(root, 'public', rel)
  mkdirSync(path.dirname(out), { recursive: true })
  writeFileSync(out, body)
}
// every file in public/ that is not a page, so the middleware can give anything else the site's 404 page
const statics: string[] = []
const walk = (dir: string) => {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f)
    if (statSync(p).isDirectory()) walk(p)
    else if (!f.endsWith('.html')) statics.push('/' + path.relative(path.join(root, 'public'), p).split(path.sep).join('/'))
  }
}
walk(path.join(root, 'public'))
statics.push('/404.html')
statics.sort()
// live: public/_live/ holds the pages with Tag Manager, served by src/middleware.ts on the live domain only
const routes = { routes: siteRoutes(content), files: statics, live: hasLiveCopies(content), redirects: (content.redirects || []).filter((r) => r.from && r.to) }
mkdirSync(path.join(root, 'src/generated'), { recursive: true })
writeFileSync(path.join(root, 'src/generated/site-routes.json'), JSON.stringify(routes, null, 2) + '\n')
console.log(`rendered ${files.size} files (${routes.routes.length} pages and posts${routes.live ? ', plus the live-domain copies with Tag Manager' : ', no Tag Manager container set'})`)
