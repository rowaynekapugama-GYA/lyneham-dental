/**
 * npm run qa:editor: every page as the visual editor shows it (edit marks, Site Settings chips), with the marks
 * taken out again, must be byte for byte the public page.
 */
import { loadContent } from '../../src/content/load'
import { makeCtx, renderPage, stripEditMarks } from '../../src/render/page'
import { withBlogState } from '../../src/render/site'

const content = withBlogState(loadContent())
const pub = makeCtx(content)
const edit = makeCtx(content, { edit: true })
let ok = 0, bad = 0, marks = 0, chips = 0
for (const pg of content.pages) {
  const want = renderPage(pg, pub)
  const shown = renderPage(pg, edit)
  marks += (shown.match(/ data-edit="/g) || []).length
  chips += (shown.match(/class="ldc-chip"/g) || []).length
  const back = stripEditMarks(shown)
  if (back === want) { ok++; continue }
  bad++
  let i = 0
  while (i < want.length && want[i] === back[i]) i++
  console.log(`  DIFF ${pg.file} at ${i}\n    want: ${JSON.stringify(want.slice(Math.max(0, i - 80), i + 80))}\n    got:  ${JSON.stringify(back.slice(Math.max(0, i - 80), i + 80))}`)
}
console.log(`${ok} of ${ok + bad} pages: editor view minus marks = public page (${marks} editable wording marks, ${chips} Site Settings chips)`)
process.exit(bad ? 1 : 0)
