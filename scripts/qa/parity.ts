/**
 * npm run qa:parity -- <folder with the approved v1.8.0 site>
 * Renders content/ and compares every page with the approved files, byte for byte.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { loadContent } from '../../src/content/load'
import { renderSite } from '../../src/render/site'

const ref = process.argv[2]
if (!ref) { console.error('usage: npm run qa:parity -- <approved site folder>'); process.exit(2) }
const files = renderSite(loadContent())
let same = 0, diff = 0
for (const [rel, body] of files) {
  if (!rel.endsWith('.html')) continue
  const p = path.join(ref, rel)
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
