/**
 * qa:banned. Fails on AHPRA trouble words anywhere a reader sees them (dashboard text, help text, docs and code),
 * and on testimonial or review components in the site.
 *
 * The client's approved wording in content/ is never rewritten here: any match there must be listed in
 * data/ahpra-flagged.json, which records it as reported to the practice (audit/AUDIT-REPORT.md, section 13).
 * Lines that quote the rules themselves (the AHPRA reminder) carry the marker qa:allow, or are in the CHANGELOG,
 * which quotes old wording.
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const SKIP = new Set(['node_modules', '.next', 'media', '.git', 'migrations', 'public', 'generated', 'audit'])
const EXT = /\.(ts|tsx|js|mjs|css|scss|json|md|html|txt|sh|xml|py)$/
const files = []
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p)
    else if (EXT.test(e.name)) files.push(p)
  }
}
walk(ROOT)

const RULES = [
  ['"pain-free"', /\bpain[- ]?free\b|\bpainless\b/i],
  ['"guaranteed"', /\bguarantee[ds]?\b/i],
  ['"best" as a claim', /\bbest (?:dentists?|dental|care|practice|clinic|results?|treatments?|team|in (?:canberra|town|the act))\b|\b(?:the|our) best\b/i],
  ['"expert"', /\bexperts?\b|\bexpertise\b/i],
  ['"number one" or "leading"', /\b(?:number one|#1|leading dentist|top dentist)\b/i],
  ['urgency wording', /\b(?:hurry(?: up| now|!)|act now|limited time|limited spots|don'?t miss out|while (?:stocks|spots) last|offer ends soon|book now before)/i],
  ['testimonial component', /class="[^"]*\b(?:testimonial|review-slider|reviews?)\b/i],
]
const flagged = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ahpra-flagged.json'), 'utf8')).flagged
const seen = new Set()
const problems = []
for (const f of files) {
  const rel = path.relative(ROOT, f).split(path.sep).join('/')
  if (rel === 'scripts/qa/banned.mjs' || rel === 'CHANGELOG.md' || rel === 'data/ahpra-flagged.json') continue
  const lines = fs.readFileSync(f, 'utf8').split('\n')
  lines.forEach((line, i) => {
    if (/qa:allow/.test(line)) return
    for (const [name, re] of RULES) {
      if (!re.test(line)) continue
      if (rel.startsWith('content/')) {
        const hit = flagged.find((x) => x.file === rel && line.includes(x.phrase))
        if (hit) { seen.add(hit.phrase); continue }
      }
      problems.push(`${rel}:${i + 1}  ${name}: ${line.trim().slice(0, 140)}`)
    }
  })
}
console.log(`qa:banned checked ${files.length} files`)
for (const x of flagged) console.log(`  flagged for the practice, not changed: ${x.file} "${x.phrase}"${seen.has(x.phrase) ? '' : ' (no longer found)'}`)
if (problems.length) {
  for (const p of problems.slice(0, 60)) console.log('  ' + p)
  console.log(`${problems.length} problem(s)`)
  process.exit(1)
}
console.log('clean')
