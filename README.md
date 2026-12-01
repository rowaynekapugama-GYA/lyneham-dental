# Lyneham Dental Care: website (static, Vercel)

Production build of the approved design: 40 pages plus a 404, plain HTML/CSS/JS, no build step. Vercel project `lyneham-dental`, preview `https://lyneham-dental.vercel.app`, live domain `https://lynehamdentalcare.com.au` (apex primary, www 308 to apex). URLs follow the client's developer instructions (for example `/services/general/fillings/`). The contact form sends through a small serverless function (`api/enquiry.js`) using SMTP2GO.

## Deploy from Terminal
Save `deploy-lyneham.sh` and the newest `lyneham-dental-care-vercel.zip` in Downloads, then run:

    bash ~/Downloads/deploy-lyneham.sh

The script keeps a working copy of the repo at `~/gya-sites/lyneham-dental` (it clones it the first time). Each run checks the copy is clean and up to date, makes a local backup branch, copies the newest zip in (keeping `.git`, `.env*` and `.vercel`), shows the changes, and commits and pushes to `main` only after you type y. Vercel deploys from `main` automatically. It prints the rollback commands at the end.

## First-time Vercel setup
1. Vercel: Add New Project, import the repo. Framework Preset: **Other** (detected automatically). Build Command: none. Output Directory: the repo root (default). Install Command: none.
2. Settings, Environment Variables (Production and Preview):

   | Variable | Value |
   |---|---|
   | `SMTP2GO_API_KEY` | the practice's SMTP2GO API key (its own account, not another client's) |
   | `SENDER_EMAIL` | `Lyneham Dental Care <website@lynehamdentalcare.com.au>` once lynehamdentalcare.com.au is verified in SMTP2GO |
   | `ENQUIRY_TO` | comma-separated recipients, e.g. `admin@lynehamdentalcare.com.au,<SmileOx intake address>,rowayne@gyaclients.com` |

   If `ENQUIRY_TO` is not set, enquiries go to admin@lynehamdentalcare.com.au and rowayne@gyaclients.com. Redeploy after adding variables.
3. Test on the preview link: open a few pages, open the Services menu, submit the contact form once and confirm the email arrives. Preview links (`*.vercel.app`) are noindexed automatically.
4. Domain: add `lynehamdentalcare.com.au` and `www.lynehamdentalcare.com.au`, make the apex primary with www redirecting (308), and point DNS as Vercel instructs.
5. Submit `https://lynehamdentalcare.com.au/sitemap.xml` in Google Search Console.

## What's configured
- `vercel.json`: 301 redirects from every known old Drupal address (one hop, with or without a trailing slash), then a last rule that adds the trailing slash to any other page address in one 308 (`/api/` excluded). Vercel's `trailingSlash` setting is deliberately not used: it runs before redirects and broke them. New redirects go above the last rule.
- Headers: HSTS, Content-Security-Policy (allows Google Fonts, the Maps embed, Zavy, GTM and GA4, the Meta Pixel), X-Content-Type-Options, Referrer-Policy, X-Frame-Options, Permissions-Policy; `X-Robots-Tag: noindex, nofollow` only on `*.vercel.app`; CSS/JS revalidated on every visit and images cached for a day.
- `sitemap.xml` (40 addresses, written by hand, real `lastmod` dates) and `robots.txt` (blocks `/api/`). Schema: Dentist on the homepage, contact and suburb pages; FAQPage on treatment and suburb pages; BreadcrumbList on every inner page. Open Graph image `images/og-lyneham-dental-care.jpg` (1200 x 630) and Twitter card on every page.
- `/blog/` has no articles yet, so it is `noindex, follow` and out of the sitemap. See `docs/SEO-HANDOVER.md` before publishing the first article.
- Google Tag Manager: one switched-off slot, `GTM_ID` in the `SITE` settings at the top of `main.js`. Empty means nothing loads; fill in the container ID to turn it on.
- Online booking: every Book button goes to `/book-online/`, which embeds Zavy360. The booking address is in two places on that page (`book-online/index.html`: the iframe `src` and the fallback link); if Zavy ever issues a new link, change both. The buttons themselves read `BOOKING_URL` in `main.js`.
- Booking clicks push a `book_online` event to `window.dataLayer`, ready for a GTM trigger once `GTM_ID` is set.
- `CHANGELOG.md` lists every release, including wording removed so it can be restored later.

## Not in this build (by design)
Hero B and the review bar (review-only), the Smile Gallery (until there are consented cases), the newsletter signup (no mailing list yet).

## Go-live
The runbook (what we need, DNS records to keep, the switch, checks, rollback) is `docs/GO-LIVE.md`, with a read-only check script, `docs/check-golive.sh` (`dns`, `hosts`, `pre` and `live` modes). The SEO team's notes, page table and redirect map are in `docs/SEO-HANDOVER.md`. The docs folder is not deployed.

## Facts check (1 December 2026)
On every page, in the schema and in the footer: 45 Hall Street, Lyneham ACT 2602 (at the Lyneham Shops); 02 6249 1785; Monday to Friday, 8.30am to 5.30pm, closed public holidays; HICAPS on-the-spot health fund claims (no fund list is named); DVA and CDBS (children aged 2 to 17) welcome; ABN 80 436 631 241, The Trustee for The LDC Trust (privacy policy); Dr Patrick Huang BSc (SFU), BDent (SYD); Dr Kaitlyn Beers BDS (Adel); Dr Hung-Ting Lin BPharm (USYD), DMD (USYD); Dr Teresa Viengkhou BSc (MON), DMD (USYD). No conflicts found between pages. healthdirect's listing matches the address, phone and weekday hours. The Google Business Profile couldn't be checked from GYA's workspace: check it matches at launch.

## Client dashboard
This site is static and has no dashboard, so every wording, photo or SEO change goes through GYA as a code change. Adding one after launch means moving the 40 pages onto the GYA Site Kit (Next.js with Payload CMS, Neon Postgres, Vercel Blob): page content into collections, the same URLs, redirects and schema carried over, then a check that every page matches. Roughly a one to two week job, which can go on a preview address first with no downtime.

The full list is in REVIEW.md in the design zip. The main items: privacy policy wording from the practice, written approval from staff shown in the Welcome, Our Team and Fees photos, the flagged AHPRA wording, the CDBS age range, the Zavy link, and the SMTP2GO sender domain.
