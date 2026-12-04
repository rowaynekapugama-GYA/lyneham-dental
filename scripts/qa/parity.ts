/**
 * npm run qa:parity -- <folder with the approved v1.8.0 site>
 * Renders content/ and compares every page with the approved files, byte for byte, once the two tags added in
 * v2.0.3 are taken out: the Search Console tag (every page) and Tag Manager (the live-domain copies in _live/).
 * Each must be there exactly once (Tag Manager only in _live/) for a page to count as identical.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { loadContent } from '../../src/content/load'
import { renderSite } from '../../src/render/site'
import { gtmTag, LIVE_DIR, validGtmId, verificationTag } from '../../src/render/tracking'

const ref = process.argv[2]
if (!ref) { console.error('usage: npm run qa:parity -- <approved site folder>'); process.exit(2) }
const content = loadContent()
const files = renderSite(content)
const gtm = validGtmId(content.settings.tracking?.gtmId)
const count = (s: string, sub: string) => s.split(sub).length - 1
let same = 0, diff = 0
for (const [rel, out] of files) {
  if (!rel.endsWith('.html')) continue
  const live = rel.startsWith(LIVE_DIR + '/')
  const tags = (live && gtm ? gtmTag(gtm) : '') + verificationTag()
  if (count(out, tags) !== 1 || count(out, 'google-site-verification') !== 1 || count(out, 'googletagmanager.com') !== (live ? 1 : 0)) {
    diff++
    console.log(`  TAGS ${rel}: the Search Console tag${live ? ' and Tag Manager' : ''} not exactly once in the head`)
    continue
  }
  const body = out.replace(tags, '')
  const p = path.join(ref, live ? rel.slice(LIVE_DIR.length + 1) : rel)
  if (!existsSync(p)) { console.log(`  new  ${rel}`); continue }
  const want = readFileSync(p, 'utf8')
  if (want === body) { same++; continue }
  diff++
  let i = 0
  while (i < want.length && want[i] === body[i]) i++
  console.log(`  DIFF ${rel} at ${i}\n    want: ${JSON.stringify(want.slice(Math.max(0, i - 60), i + 100))}\n    got:  ${JSON.stringify(body.slice(Math.max(0, i - 60), i + 100))}`)
}
console.log(`${same} of ${same + diff} pages identical`)
process.exit(diff ? 1 : 0)
