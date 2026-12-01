import type { CollectionConfig } from 'payload'
import { adminOnly, loggedIn } from '../access'

/**
 * Every website form submission, kept even if the email does not arrive. This is health information:
 * signed-in staff only, never in analytics, logs or addresses.
 */
export const Enquiries: CollectionConfig = {
  slug: 'enquiries',
  admin: { useAsTitle: 'name', defaultColumns: ['createdAt', 'formName', 'name', 'emailStatus'], group: 'Enquiries' },
  access: { read: loggedIn, create: () => false, update: loggedIn, delete: adminOnly },
  defaultSort: '-createdAt',
  fields: [
    { name: 'formName', type: 'text', defaultValue: 'Contact form' },
    { name: 'name', type: 'text' },
    { name: 'phone', type: 'text' },
    { name: 'email', type: 'text' },
    { name: 'contactMethod', type: 'text' },
    { name: 'message', type: 'textarea' },
    { name: 'page', type: 'text' },
    {
      name: 'emailStatus', type: 'select', defaultValue: 'sent',
      options: [{ label: 'Emailed', value: 'sent' }, { label: 'Email failed', value: 'failed' }, { label: 'Email not set up', value: 'not-configured' }],
    },
    { name: 'followedUp', type: 'checkbox', defaultValue: false },
    { name: 'notes', type: 'textarea' },
  ],
}
