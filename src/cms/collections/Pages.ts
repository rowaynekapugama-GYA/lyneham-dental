import type { CollectionConfig } from 'payload'
import { adminOnly, loggedIn } from '../access'
import { markChanged, markDeleted } from '../hooks'

/**
 * One document per page. The page's sections and values are kept as JSON text in `model` (text, not jsonb,
 * because jsonb reorders keys, and the JSON must round trip to content/ byte for byte). The dashboard edits it
 * through /api/dashboard/pages, which checks the values; the HTML templates stay in the repo.
 */
export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'route', 'group', 'updatedAt'], group: 'Content' },
  access: { read: loggedIn, update: adminOnly, create: adminOnly, delete: adminOnly },
  hooks: { afterChange: [markChanged], afterDelete: [markDeleted] },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true, index: true },
    { name: 'title', type: 'text', required: true },
    { name: 'route', type: 'text' },
    { name: 'group', type: 'text' },
    { name: 'lastmod', type: 'text' },
    { name: 'updatedBy', type: 'text' },
    { name: 'model', type: 'textarea', required: true, maxLength: 5_000_000, admin: { readOnly: true } },
    /** the previous saves, newest first, so a page can be put back (see README-CMS.md) */
    { name: 'history', type: 'textarea', maxLength: 20_000_000, admin: { readOnly: true } },
  ],
}
