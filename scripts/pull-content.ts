/**
 * Build step (with a database): the dashboard's content into content/, so the site is rendered from what was
 * saved. An empty database (nothing imported yet) leaves the repo's files as they are.
 */
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { readSnapshot, writeSnapshot } from '../src/cms/sync/files'
import { exportContent } from '../src/cms/sync/db'

const payload = await getPayload({ config })
const snap = await exportContent(payload, readSnapshot())
if (!snap) console.log('the dashboard has no pages yet (not imported): building from the files in the repo')
else {
  writeSnapshot(snap)
  console.log(`pulled ${snap.pages.length} pages, ${snap.posts.length} posts and ${snap.redirects.length} redirects from the dashboard`)
}
process.exit(0)
