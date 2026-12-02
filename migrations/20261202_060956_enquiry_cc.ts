import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/** v2.0.2: Site Settings, Enquiry copies (CC). Safe to run more than once. */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "enquiry_cc" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "enquiry_cc";`)
}
