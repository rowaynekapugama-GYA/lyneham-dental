/**
 * The Vercel build (npm run build).
 *
 *   1. with a database: run the migrations, then pull the dashboard's content into content/
 *   2. render the public site from content/ into public/
 *   3. next build (the dashboard at /admin, Payload at /cms, the API routes)
 *
 * Without DATABASE_URL, or with an empty or unreachable database, step 1 changes nothing and the site is
 * built from the JSON committed in the repo: exactly the approved v1.8.0 pages.
 */
import { spawnSync } from 'node:child_process'

const hasDb = Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL)
const env = { ...process.env, NODE_OPTIONS: [process.env.NODE_OPTIONS, '--no-deprecation'].filter(Boolean).join(' ') }
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'

function run(label, args, { optional = false } = {}) {
  console.log(`\n> ${label}`)
  const r = spawnSync(npx, args, { stdio: 'inherit', env })
  if (r.status !== 0) {
    if (optional) {
      console.warn(`! ${label} did not finish; carrying on with the files in the repo`)
      return false
    }
    console.error(`x ${label} failed`)
    process.exit(r.status ?? 1)
  }
  return true
}

if (hasDb) {
  if (run('database migrations', ['payload', 'migrate', '--force-accept-warning'], { optional: true })) {
    run('pull the dashboard content', ['tsx', 'scripts/pull-content.ts'], { optional: true })
  }
} else {
  console.log('\n> no DATABASE_URL: building from the files in the repo')
}
run('render the public site', ['tsx', 'scripts/render-site.ts'])
run('next build', ['next', 'build'])
