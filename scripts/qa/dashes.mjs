/**
 * qa:dashes. No em dash or en dash anywhere: site content, dashboard text, help text, docs, code and comments.
 * (Written as \u escapes in code that has to recognise them.)
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(process.argv[2] || process.cwd())
const SKIP = new Set(['node_modules', '.next', 'media', '.git'])
const EXT = /\.(ts|tsx|js|mjs|cjs|css|scss|json|md|html|txt|sh|xml|py|yml|yaml|example|svg)$|^\.(gitignore|vercelignore|env\.example)$/
const BAD = /[\u2013\u2014]/
const hits = []
let n = 0
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p)
    else if (EXT.test(e.name)) {
      n++
      fs.readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (BAD.test(l)) hits.push(`${path.relative(ROOT, p)}:${i + 1}  ${l.trim().slice(0, 120)}`) })
    }
  }
}
walk(ROOT)
console.log(`qa:dashes checked ${n} files`)
if (hits.length) { hits.slice(0, 50).forEach((h) => console.log('  ' + h)); console.log(`${hits.length} line(s) with an em or en dash`); process.exit(1) }
console.log('clean')
