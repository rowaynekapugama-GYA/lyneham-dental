import crypto from 'crypto'
import path from 'path'
import { fileURLToPath } from 'url'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'

import { Users } from './cms/collections/Users'
import { Pages } from './cms/collections/Pages'
import { Posts } from './cms/collections/Posts'
import { Media } from './cms/collections/Media'
import { Enquiries } from './cms/collections/Enquiries'
import { Redirects } from './cms/collections/Redirects'
import { SiteSettings } from './cms/globals/SiteSettings'
import { SiteStatus } from './cms/globals/SiteStatus'
import { allowedOrigins, serverURL } from './cms/origins'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  routes: { admin: '/cms', api: '/api' },
  admin: {
    user: Users.slug,
    meta: { titleSuffix: ' | Lyneham Dental Care (GYA)' },
    avatar: 'default',
    importMap: { baseDir: path.resolve(dirname) },
  },
  collections: [Pages, Posts, Media, Enquiries, Redirects, Users],
  globals: [SiteSettings, SiteStatus],
  // Never a known value in production: without PAYLOAD_SECRET, sign-ins simply do not last.
  secret: process.env.PAYLOAD_SECRET ||
    (process.env.NODE_ENV !== 'production' ? 'local-development-only-secret' : crypto.randomBytes(32).toString('hex')),
  serverURL,
  cors: allowedOrigins(),
  csrf: allowedOrigins(),
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts'), autoGenerate: false },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL || process.env.POSTGRES_URL || '' },
    push: false,
    migrationDir: path.resolve(dirname, '../migrations'),
  }),
  plugins: [
    // new uploads go to Vercel Blob (public store, Sydney); the files are addressed directly, never through a function
    vercelBlobStorage({
      enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      alwaysInsertFields: true,
      addRandomSuffix: true,
      collections: { media: { disablePayloadAccessControl: true } },
      token: process.env.BLOB_READ_WRITE_TOKEN || '',
    }),
  ],
  upload: { limits: { fileSize: 25 * 1024 * 1024 } },
  graphQL: { disable: true },
  sharp,
  telemetry: false,
})
