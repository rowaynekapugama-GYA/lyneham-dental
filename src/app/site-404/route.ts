/** The site's own 404 page (see ./respond.ts). */
import { respond404 } from './respond'

export const dynamic = 'force-static'

export const GET = () => respond404(false)
export const HEAD = () => respond404(false, true)
