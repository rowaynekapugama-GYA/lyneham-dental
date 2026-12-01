import type { CollectionConfig } from 'payload'
import { loggedIn } from '../access'
import { markChanged, markDeleted } from '../hooks'
import { cleanPostBody } from '../sanitize'

/** Blog posts. Written in the dashboard's Blog Posts editor; the body is cleaned before it is saved. */
export const Posts: CollectionConfig = {
  slug: 'posts',
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'status', 'date'], group: 'Content' },
  access: { read: loggedIn, create: loggedIn, update: loggedIn, delete: loggedIn },
  hooks: {
    // the body is cleaned however it arrives (the dashboard, /cms or the API)
    beforeChange: [({ data }) => (data && typeof data.body === 'string' ? { ...data, body: cleanPostBody(data.body) } : data)],
    afterChange: [markChanged],
    afterDelete: [markDeleted],
  },
  fields: [
    { name: 'slug', type: 'text', required: true, unique: true, index: true },
    { name: 'status', type: 'select', defaultValue: 'draft', options: [{ label: 'Draft', value: 'draft' }, { label: 'Published', value: 'published' }] },
    { name: 'title', type: 'text', required: true },
    { name: 'date', type: 'text' },
    { name: 'author', type: 'text' },
    { name: 'category', type: 'text' },
    { name: 'summary', type: 'textarea' },
    { name: 'image', type: 'text' },
    { name: 'imageMedia', type: 'upload', relationTo: 'media' },
    { name: 'imageAlt', type: 'text' },
    { name: 'body', type: 'textarea', maxLength: 2_000_000 },
    { name: 'seoTitle', type: 'text' },
    { name: 'seoDescription', type: 'textarea' },
    { name: 'noindex', type: 'checkbox', defaultValue: false },
    { name: 'lastmod', type: 'text' },
  ],
}
