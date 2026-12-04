import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * v2.0.3: puts GYA's Google Tag Manager container (GTM-WWWFKFSP) into Site Settings, Tracking, but only when
 * that field is empty. A different container already there is kept as it is (the build log says so), and
 * nothing else in Site Settings changes. Payload records the migration, so it runs once; running the same
 * logic again does nothing. It never throws: if it did, the build would skip pulling the dashboard's content.
 */
const GTM_ID = 'GTM-WWWFKFSP'

type Row = { id: number; model: string | null }

export async function up({ db }: MigrateUpArgs): Promise<void> {
  try {
    const res = (await db.execute(sql`SELECT "id", "model" FROM "site_settings" ORDER BY "id" LIMIT 1`)) as unknown as { rows?: Row[] }
    const row = (res.rows ?? (res as unknown as Row[]))[0]
    if (!row?.model) {
      console.log('[gtm] Site Settings not imported yet: the container comes from content/site-settings.json')
      return
    }
    const settings = JSON.parse(row.model) as { tracking?: { gtmId?: string } }
    const have = String(settings.tracking?.gtmId ?? '').trim()
    if (have.toUpperCase() === GTM_ID) {
      console.log(`[gtm] Site Settings already has ${GTM_ID}: nothing changed`)
      return
    }
    if (have) {
      console.log(`[gtm] NOT CHANGED: Site Settings already holds a different container (${have.replace(/[^A-Za-z0-9-]/g, '').slice(0, 20)}); ${GTM_ID} was not set`)
      return
    }
    settings.tracking = { ...(settings.tracking || {}), gtmId: GTM_ID }
    await db.execute(sql`UPDATE "site_settings" SET "model" = ${JSON.stringify(settings)} WHERE "id" = ${row.id}`)
    console.log(`[gtm] Site Settings, Tracking: the empty container field set to ${GTM_ID}`)
  } catch (e) {
    console.log(`[gtm] Site Settings not changed (${(e as Error).message.slice(0, 120)})`)
  }
}

/** Leaves Site Settings alone: the container is changed or emptied in the dashboard (Site Settings, GYA only). */
export async function down(_args: MigrateDownArgs): Promise<void> {}
