/**
 * Saves a website form submission to the dashboard's Enquiries. Never throws (the email matters more), and
 * never writes what was submitted to the logs: enquiries are health information.
 */
import { getPayload } from 'payload'
import config from '@payload-config'

export interface EnquiryRecord {
  formName: string
  name: string
  phone: string
  email: string
  contactMethod: string
  message: string
  page: string
  emailStatus: 'sent' | 'failed' | 'not-configured'
}

export async function logEnquiry(data: EnquiryRecord): Promise<void> {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) return
  try {
    const payload = await getPayload({ config })
    await payload.create({ collection: 'enquiries', data, overrideAccess: true, context: { skipStatus: true } })
  } catch {
    console.error('An enquiry could not be saved to the dashboard (it was still emailed if email is set up).')
  }
}

/** Enquiry recipients and copies (CC) set in Site Settings (GYA only), as typed; blank when not set. */
export async function savedRecipients(): Promise<{ to: string; cc: string }> {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) return { to: '', cc: '' }
  try {
    const payload = await getPayload({ config })
    const g = (await payload.findGlobal({ slug: 'site-settings', overrideAccess: true, depth: 0 })) as { enquiryRecipients?: string; enquiryCc?: string }
    return { to: String(g?.enquiryRecipients || ''), cc: String(g?.enquiryCc || '') }
  } catch {
    return { to: '', cc: '' }
  }
}
