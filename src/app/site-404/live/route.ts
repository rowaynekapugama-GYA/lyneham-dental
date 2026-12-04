/** The site's own 404 page on the live domain, with Tag Manager in the head (see ../respond.ts). */
import { respond404 } from '../respond'

export const dynamic = 'force-static'

export const GET = () => respond404(true)
export const HEAD = () => respond404(true, true)
