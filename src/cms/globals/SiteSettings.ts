import type { GlobalConfig } from 'payload'
import { adminOnly, loggedIn } from '../access'
import { markGlobalChanged } from '../hooks'

/**
 * Practice details, hours, links, tracking and SEO defaults (`model`, JSON text), and the footer's wording
 * (`footer`, JSON text). Saved through /api/dashboard/settings, which keeps the GYA-only parts (tracking,
 * enquiry recipients and copies, the map embed, hiding the whole site from Google) for admins.
 */
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  access: { read: loggedIn, update: adminOnly },
  hooks: { afterChange: [markGlobalChanged] },
  fields: [
    { name: 'model', type: 'textarea', maxLength: 1_000_000 },
    { name: 'footer', type: 'textarea', maxLength: 1_000_000 },
    { name: 'enquiryRecipients', type: 'text', admin: { description: 'Comma separated. Blank uses ENQUIRY_TO, then admin@lynehamdentalcare.com.au.' } },
    { name: 'enquiryCc', type: 'text', admin: { description: 'Copies (CC), comma separated. Blank uses ENQUIRY_CC, then rowayne@gyaclients.com.' } },
  ],
}
