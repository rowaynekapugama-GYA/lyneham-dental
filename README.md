# Lyneham Dental Care: website and client dashboard (Vercel)

The approved design, 41 pages and a branded 404, served as static HTML exactly as approved, plus the GYA client dashboard at `/admin` where the practice edits its own wording, photos, practice details, SEO and blog. Vercel project `lyneham-dental`, preview `https://lyneham-dental.vercel.app`, live domain `https://lynehamdentalcare.com.au` (apex primary, www 308 to apex). URLs follow the client's developer instructions (for example `/services/general/fillings/`).

**The dashboard, its Vercel settings, variables, first login and rollout: `README-CMS.md`.** The practice's guide: `docs/HOW-TO-UPDATE.md`. Go-live: `docs/GO-LIVE.md`.

## How changes reach the site
- **Wording, photos, practice details, SEO, blog posts:** the practice (or GYA) in `/admin`, then Publish website, which rebuilds the site from the dashboard.
- **Code and design:** Git only. Commit to a branch, check its Vercel preview, then fast-forward `main`. Vercel deploys `main` to production.
- The old `deploy-lyneham.sh` that copied a zip over the repo **must no longer be used**: it would write the v1.x files over this build.

## Build (Vercel runs this)
`vercel.json`: framework `nextjs`, install `npm ci`, build `npm run build`, region `syd1`. The build runs the database migrations and pulls the dashboard's content into `content/` (only with a database that has been imported), renders the pages into `public/`, then runs `next build`. With no `DATABASE_URL` it builds the approved v1.8.0 pages from `content/`. Details and what in Vercel's settings would override this: `README-CMS.md`.

Local:

    npm ci
    npm run build          # without DATABASE_URL: the public site, and /admin says it isn't set up yet
    npm start

## What's configured
- `src/middleware.ts`: 301 redirects from every known old Drupal address (`data/legacy-redirects.json`, one hop, with or without a trailing slash, matched without regard to capitals as Vercel did), the dashboard's own redirects, then one 308 that adds the trailing slash to any other page address (never `/api/`, `/admin`, `/cms` or `/.well-known/`), and the branded 404 page with a real 404 status for anything else.
- `next.config.mjs`: HSTS, Content-Security-Policy (allows Google Fonts, the Maps embed, Zavy, GTM and GA4, the Meta Pixel), X-Content-Type-Options, Referrer-Policy, X-Frame-Options, Permissions-Policy; `X-Robots-Tag: noindex, nofollow` on `*.vercel.app` and on `/admin`, `/cms` and `/api`, which have their own CSP; CSS and JS revalidated on every visit and images cached for a day.
- `sitemap.xml` and `robots.txt` are written at build time (`src/render/site.ts`): 40 addresses with real `lastmod` dates, `/blog/` added automatically once it has a published post; robots blocks `/api/`, `/admin/` and `/cms/`. Schema: Dentist on the homepage, contact and suburb pages; FAQPage on treatment and suburb pages; BreadcrumbList on every inner page; Article on blog posts. Open Graph image `images/og-lyneham-dental-care.jpg` (1200 x 630) and Twitter card on every page.
- `/blog/` has no articles yet, so it is `noindex, follow` and out of the sitemap until the first post is published. See `docs/SEO-HANDOVER.md` before publishing it.
- Google Tag Manager: `GTM-WWWFKFSP` (v2.0.3), set in Site Settings, Tag Manager container ID (GYA only). In the head of every page on the live domain only; never on `*.vercel.app`, previews or the dashboard. Empty means nothing loads.
- Google Search Console verification tag (HTML tag method) in the head of every page (`src/render/tracking.ts`).
- Online booking: every Book button goes to `/book-online/`, which embeds Zavy360. The Zavy address is Site Settings, Booking link.
- Booking clicks push a `book_online` event to `window.dataLayer`, ready for a GTM trigger.
- `CHANGELOG.md` lists every release, including wording removed so it can be restored later.

## Not in this build (by design)
Hero B and the review bar (review-only), the Smile Gallery (until there are consented cases), the newsletter signup (no mailing list yet).

## Go-live
The runbook (what we need, DNS records to keep, the switch, the dashboard steps, checks, rollback) is `docs/GO-LIVE.md`, with a read-only check script, `docs/check-golive.sh` (`dns`, `hosts`, `pre` and `live` modes). The SEO team's notes, page table and redirect map are in `docs/SEO-HANDOVER.md`. The staging audit for v2.0.0 is `audit/AUDIT-REPORT.md`. The docs, audit and tools folders are not deployed.

## Facts check (1 December 2026)
On every page, in the schema and in the footer: 45 Hall Street, Lyneham ACT 2602 (at the Lyneham Shops); 02 6249 1785; Monday to Friday, 8.30am to 5.30pm, closed public holidays; HICAPS on-the-spot health fund claims (no fund list is named); DVA and CDBS (children aged 2 to 17) welcome; ABN 80 436 631 241, The Trustee for The LDC Trust (privacy policy); Dr Patrick Huang BSc (SFU), BDent (SYD); Dr Kaitlyn Beers BDS (Adel); Dr Hung-Ting Lin BPharm (USYD), DMD (USYD); Dr Teresa Viengkhou BSc (MON), DMD (USYD). No conflicts found between pages. healthdirect's listing matches the address, phone and weekday hours. The Google Business Profile couldn't be checked from GYA's workspace: check it matches at launch.

Once the dashboard is live, the practice details above are edited in Site Settings and the privacy policy on the website itself (see `README-CMS.md`).
