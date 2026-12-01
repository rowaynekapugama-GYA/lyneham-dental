/**
 * npm run seed [-- --reset]: the files in content/ into the dashboard's database.
 * Without --reset it only adds what is missing (the dashboard's Import missing content);
 * with --reset the database is made to match the files (Reset from files).
 */
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { readSnapshot } from '../src/cms/sync/files'
import { importContent } from '../src/cms/sync/db'

const payload = await getPayload({ config })
const r = await importContent(payload, readSnapshot(), process.argv.includes('--reset') ? 'reset' : 'missing')
console.log(`added ${r.added}, updated ${r.updated}, removed ${r.removed}`)
process.exit(0)
