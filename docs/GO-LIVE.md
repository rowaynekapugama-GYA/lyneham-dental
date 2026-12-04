# Lyneham Dental Care: go-live runbook

Moving `lynehamdentalcare.com.au` from the old Drupal 7 site (built by Agileware) to this Vercel site. Updated 1 December 2026 for v2.0.0 (the client dashboard): the dashboard steps are section 0 and section 3, steps 3a and 14a.

GYA does the switch. Nothing has been changed at the registrar, the DNS host or in Vercel's domains or settings. The docs folder is kept off the live site (`.vercelignore`).

- **Vercel project:** `lyneham-dental` (repo `rowaynekapugama-GYA/lyneham-dental`, deploys from `main`)
- **Preview address:** https://lyneham-dental.vercel.app
- **Primary host:** the apex `lynehamdentalcare.com.au`, with `www` sending a 308 to it. The old site's canonical tag is the apex, and Google indexes apex addresses, so this keeps what already ranks.

## What we need, in order

1. **The DNS host login** (or the person who manages it). We don't know yet whether it is Agileware, the registrar or someone else: `bash docs/check-golive.sh dns` names it (the `NS` lines and the whois registrar).
2. **Where email is hosted** for admin@lynehamdentalcare.com.au. The `MX` lines from the same check show it. See the warning in section 1.
3. **SMTP2GO access** for the practice's account, to verify the domain for the form's From address (section 3, step 2).
4. **The GTM container ID** from our team: done in v2.0.3, `GTM-WWWFKFSP` (section 6).
5. **Google Search Console and Google Business Profile access** for the practice.
6. **A launch time outside clinic hours** (the practice is open Monday to Friday, 8.30am to 5.30pm), agreed with Dr Huang.

## The check script

Runs on a Mac from the working copy, and changes nothing:

    cd ~/gya-sites/lyneham-dental
    bash docs/check-golive.sh dns                                    # DNS today, saved to your Desktop
    bash docs/check-golive.sh hosts                                  # where apex and www land today
    bash docs/check-golive.sh pre https://lyneham-dental.vercel.app  # before the switch
    bash docs/check-golive.sh live                                   # straight after the switch

If the preview has Vercel Deployment Protection switched on, `pre` will see 401s. Run it with protection off, or check the same addresses in a browser.

## 0. The dashboard, before go-live

The full setup is in `README-CMS.md`. In order, all on the staging address (`https://lyneham-dental.vercel.app`):

1. In Vercel (project `lyneham-dental`), check Build and Deployment: Framework Preset Next.js, Output Directory **not** overridden, Root Directory empty (`vercel.json` sets the rest).
2. Storage: create a **Neon** Postgres store (region Sydney, ap-southeast-2) and a **Blob** store (public, Sydney), and connect both to the project (Production and Preview). They add `DATABASE_URL` and `BLOB_READ_WRITE_TOKEN`.
3. Environment Variables (Production and Preview): `PAYLOAD_SECRET` (a new random 48-character string), `NEXT_PUBLIC_SERVER_URL` = `https://lyneham-dental.vercel.app`, `ALLOW_FIRST_USER` = `true`. Keep the SMTP2GO variables as they are.
4. Git, Deploy Hooks: create `Publish website` on branch `main`, and put its URL in `PUBLISH_HOOK_URL` (Production and Preview).
5. Redeploy. Open `/admin/login`, **Create the first login** (GYA admin), then delete `ALLOW_FIRST_USER` and redeploy.
6. Dashboard home: **Import missing content**, then Users: add the practice's login(s) as Editor with a temporary password.
7. Run the dashboard checks below on staging, then **Reset from files** and **Publish website**, so the test edits are gone.

Dashboard checks on staging (the same as `tools/qa/dashboard_e2e.py`, by hand):
- Sign in, a wrong password message, sign out.
- Pages: open three pages; change a word, a link and a photo (the homepage hero, by clicking the photo beside the words); Mobile view; Save changes. Preview shows them; the live page does not until Publish website.
- A shaded detail (phone) says it is changed in Site Settings. Change the phone in Site Settings, Preview the Contact page, then change it back.
- Write a test blog post, publish it, Publish website, and check `/blog/`, the post, and `/sitemap.xml` (the blog is now listed). Then delete it and Publish website again: `/blog/` is `noindex` again.
- Send the contact form: the email arrives, and the enquiry is in Enquiries with "Contact form".
- Sign in as the practice's editor: no Redirects or Users, and `/admin/users` says "That page is not here".
- Then Reset from files, Publish website, and `bash docs/check-golive.sh pre https://lyneham-dental.vercel.app` (every line ok).

## 1. DNS today

DNS lookups (`dig`) are blocked from the workspace that wrote this, so the records have to come from your Mac. Run `bash docs/check-golive.sh dns` and keep the file it saves to your Desktop: it is the record of what was there, and the `live` check compares the email records against it.

What to read in the output:

| Record | What it tells us | At go-live |
|---|---|---|
| NS | Who hosts the DNS, so whose login we need | No change |
| A on @ | The old Drupal server's IP | Change to Vercel's IP |
| AAAA on @ | Old server's IPv6, if any | Delete if it points at the old server |
| www (CNAME or A) | Old server | Change to Vercel's CNAME |
| MX | **Where email is hosted** | **Do not touch** |
| TXT on @ | SPF (`v=spf1 ...`), Google or Microsoft verification | **Do not touch** |
| TXT on _dmarc | DMARC | **Do not touch** |
| `*._domainkey` | DKIM | **Do not touch** |
| mail, webmail, autodiscover, smtp, imap, pop, ftp, cpanel | Email and hosting services | **Do not touch** |
| CAA | Which certificate authorities may issue | If CAA records exist, make sure one allows `letsencrypt.org` |

> **Email warning.** If the MX record (or `mail.lynehamdentalcare.com.au`) points at the **same server or IP as the old website**, then email is hosted on the Drupal server.
> - Changing only the apex A record and www does **not** move email. MX keeps pointing where it does today, so email keeps arriving.
> - **But** if the MX record points at the apex name itself (for example `MX 10 lynehamdentalcare.com.au`), changing the apex A record **would send email to Vercel and break it**. In that case, before the switch: add an A record `mail` with the old server's IP, and change the MX to `mail.lynehamdentalcare.com.au`. Wait for the MX TTL to pass, check email still arrives, then do the switch.
> - Either way, **don't cancel the old hosting** until email has been confirmed separately. Agileware (or whoever hosts it) should be told the website is moving and email is not.

If MX points at Microsoft 365 (`*.mail.protection.outlook.com`), Google (`*.google.com`) or another mail provider, email is independent of the website and nothing above applies.

## 2. Apex or www

`bash docs/check-golive.sh hosts` shows how the four combinations (http or https, apex or www) land today. On 1 December 2026 the old site's pages and canonical were on the apex. If the hosts check shows www is primary on the old site, stop and swap the primary in section 3 step 4.

## 3. Runbook

### The day before

1. **Lower the TTL** on the apex A record and the www record to 300 seconds (5 minutes) at the DNS host, if it allows it. The switch and any rollback then take effect within minutes.
2. **Verify the SMTP2GO sender domain** (only if `SENDER_EMAIL` in Vercel isn't already on a verified domain). In the practice's SMTP2GO account: Sending, Verified Senders, Add Sender Domain, `lynehamdentalcare.com.au`. SMTP2GO shows three CNAME records to add at the DNS host. They sit alongside existing records and don't affect email:

   | Type | Name | Points to |
   |---|---|---|
   | CNAME | `s<number>._domainkey` | `dkim.smtp2go.net` (DKIM) |
   | CNAME | `em<number>` | `return.smtp2go.net` (return path) |
   | CNAME | `link` | `track.smtp2go.net` (link tracking, optional) |

   Use the exact names SMTP2GO shows. Once verified, set `SENDER_EMAIL` to `Lyneham Dental Care <website@lynehamdentalcare.com.au>`. No SPF change is needed.
3. **Check the Vercel production environment variables** (Settings, Environment Variables, Production). Names only:
   - `SMTP2GO_API_KEY`: required, or the form returns "Email is not configured".
   - `SENDER_EMAIL`: a From address on a verified domain.
   - `ENQUIRY_TO`: optional. If set, include `rowayne@gyaclients.com` and, if the practice has one, its SmileOx intake address. If it isn't set, the code sends to admin@lynehamdentalcare.com.au and rowayne@gyaclients.com.
3a. **Dashboard variables** (Production): `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `PAYLOAD_SECRET` and `PUBLISH_HOOK_URL` are set, `ALLOW_FIRST_USER` is **not** set, and `NEXT_PUBLIC_SERVER_URL` is still the staging address (it changes in step 14a).
4. **Add both domains in Vercel** (project `lyneham-dental`, Settings, Domains):
   - Add `lynehamdentalcare.com.au` (leave "Redirect apex to www" unticked).
   - Add `www.lynehamdentalcare.com.au`, set to **Redirect to lynehamdentalcare.com.au**, status **308**.
   - Vercel shows "Invalid Configuration" and the exact A and CNAME values. Copy them. That is expected until the DNS changes.
5. **Screenshot the DNS host's record list** and run `bash docs/check-golive.sh dns` (saved to the Desktop).
6. **Run** `bash docs/check-golive.sh pre https://lyneham-dental.vercel.app`. Every line should say ok.

### The switch (outside clinic hours)

7. At the DNS host, change **only these**:

   | Type | Name | Value | Usually looks like |
   |---|---|---|---|
   | A | @ | Vercel's IP from step 4 | `76.76.21.21`, or a project-specific IP such as `216.198.79.1` |
   | CNAME | www | Vercel's target from step 4 | `cname.vercel-dns.com`, or `xxxx.vercel-dns-0xx.com` |

   - **Edit** the existing apex A record rather than adding a second one. Two A records would send some visitors to the old site.
   - **Delete** any apex AAAA record that points at the old server.
   - If www is an A record, delete it and add the CNAME.
   - **Do not touch** MX, SPF, DKIM, DMARC, verification TXT records, autodiscover, SRV, or any mail, webmail, smtp, imap, pop or ftp records.
8. **Wait for Vercel to show "Valid Configuration"** on both domains. The certificate is issued automatically, usually within minutes. If Vercel stays "Invalid" after the DNS is right, it may have cached the empty answer; it clears within an hour. No need to remove and re-add.

### Straight after: `bash docs/check-golive.sh live`

9. It checks:
   - SSL is issued and the apex is served by Vercel;
   - www, http and http://www redirect to `https://lynehamdentalcare.com.au/`;
   - every old Drupal address takes one redirect to a working page;
   - every sitemap page answers 200, and an unknown address gives 404;
   - canonicals, `sitemap.xml` and `robots.txt` are on the live domain;
   - the live site is indexable (no `X-Robots-Tag`, no robots meta on the homepage), and `/blog/` stays `noindex` until it has articles;
   - `/book-online/` has the Zavy iframe, and the enquiry function is deployed (it sends a GET, which the function refuses with 405, so no email is sent);
   - the MX records match the saved DNS check.
10. **By hand:**
    - Submit the contact form once, and confirm it reaches admin@ and rowayne@gyaclients.com.
    - Open `/book-online/` on a phone and on desktop, and go as far as the time-slot step without booking. If the frame is blank, ask Zavy to allow `lynehamdentalcare.com.au` and `www.lynehamdentalcare.com.au`. The "Open the booking page" link below the frame works regardless.
    - Send an email to admin@lynehamdentalcare.com.au from a personal address, and check it arrives.

### Within a day

11. **Google Search Console:** add a Domain property for `lynehamdentalcare.com.au`, and add its TXT record at the DNS host, alongside the existing TXT records (don't replace any). Then:
    - submit `https://lynehamdentalcare.com.au/sitemap.xml` (40 addresses);
    - use URL Inspection to request indexing of the homepage, `/services/`, `/services/general/dental-emergencies/`, `/services/restorative/cerec-one-visit-crowns/`, `/services/preventative/check-up-and-clean/` and `/contact/`.
12. **Bing Webmaster Tools:** import the site from Search Console.
13. **Google Business Profile:** website link `https://lynehamdentalcare.com.au/`, and appointment link `https://lynehamdentalcare.com.au/book-online/`.
14. **GTM:** done in v2.0.3. `GTM-WWWFKFSP` is in Site Settings and loads on the live domain only (section 6). In Tag Assistant, confirm the container connects on `https://lynehamdentalcare.com.au/`.
14a. **The dashboard on the domain:** change `NEXT_PUBLIC_SERVER_URL` (Production) to `https://lynehamdentalcare.com.au`, redeploy, sign in at `https://lynehamdentalcare.com.au/admin` and check a page opens in the editor. Tell the practice their dashboard address and send them `docs/HOW-TO-UPDATE.md`.

### For two weeks

15. Watch for 404s in Vercel (project, Logs, filter by status 404) and in Search Console (Pages, Not found). Add a redirect for any old address that turns up: dashboard, Redirects (GYA only), then Publish website. Old Drupal patterns that should be permanent belong in `data/legacy-redirects.json` instead.
16. Keep the old hosting for at least two weeks as a fallback, and longer if email lives there.

### Rollback

Put the apex A record and www record back to the old values from the saved DNS check. With a 300 second TTL it takes effect within minutes. Nothing in Vercel needs undoing; the domains can stay attached.

## 4. Old Drupal addresses

Every old address takes **one** redirect (301, or a single 308 where only a trailing slash is added) to a working page. The full map, with the reason for each, is in `docs/SEO-HANDOVER.md`.

How it works since v2.0.0: `src/middleware.ts` checks the old-site addresses first (`data/legacy-redirects.json`, with or without a trailing slash, ignoring capitals as Vercel's own matching did), then the dashboard's Redirects, then adds the trailing slash to any other page address in one 308. `/api/`, `/admin`, `/cms` and `/.well-known/` are left alone by the slash rule. Anything that is not a page or a file gets the branded 404 page with a real 404 status. (v1.8.0 did the same in `vercel.json`; Vercel's `trailingSlash` setting stays unused, because it runs before redirects.)

## 5. Indexing on preview and live

- `next.config.mjs` sends `X-Robots-Tag: noindex, nofollow` when the host matches `*.vercel.app`, and always on `/admin`, `/cms` and `/api` (which `robots.txt` also disallows). The preview and every deployment address stay out of Google; `lynehamdentalcare.com.au` doesn't match, so it's indexable from the moment it points at Vercel.
- Canonicals, Open Graph URLs and images, schema `url` and `item` addresses, `sitemap.xml` and `robots.txt` all use `https://lynehamdentalcare.com.au` already. There is no hard-coded `vercel.app` in any served file.
- Until the switch, link previews of the vercel.app address take their image from the live domain, which still serves Drupal, so shared preview links show no image. That fixes itself at the switch.

## 6. Tracking

**Status: done (v2.0.3).** Search Console verification tag (HTML tag method) on every public page, and Google Tag Manager `GTM-WWWFKFSP` at the top of the head of every public page on `lynehamdentalcare.com.au` and `www` only: never on `*.vercel.app`, previews, the dashboard or the editor preview. How it works and how to change it: README-CMS.md, "Search Console and Tag Manager".

- [x] Search Console verification tag in the head of every page (server HTML).
- [x] Tag Manager `GTM-WWWFKFSP`, once per page, live domain only.
- [ ] Search Console: Verify (HTML tag method), then submit `https://lynehamdentalcare.com.au/sitemap.xml`.
- [ ] Tag Assistant: `GTM-WWWFKFSP` connects. The container is empty until tags (GA4, Meta Pixel) are added and published in Tag Manager.

Dashboard, Site Settings, **Tag Manager container ID** (GYA only). Empty means off: no tag loads. Change the container ID (for example `GTM-ABC1234`), Save settings, Publish website: the build puts it in the head of the live-domain pages. The existing `book_online` click event already goes into `window.dataLayer`, so a GTM trigger on the custom event `book_online` picks it up. GA4 and the Meta Pixel are added inside Tag Manager. The Content-Security-Policy already allows Google Tag Manager, GA4 and the Meta Pixel.

## 7. Security headers (production)

`next.config.mjs` sends `Strict-Transport-Security` (two years, no `includeSubDomains`, so a mail or webmail subdomain on plain http isn't affected), `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` and a `Content-Security-Policy` that allows Google Fonts, the Google Maps embed, the Zavy iframe, Google Tag Manager and GA4, the Meta Pixel and Vercel's preview toolbar. If a future tag is blocked, the browser console says "Refused to load ... Content Security Policy"; add its domain to the matching directive.

## 8. Open items

- [ ] How long is CCTV footage kept, and who can view it? (privacy policy)
- [ ] One microscope or more? The homepage Welcome, the Precision card (homepage and About) and About "Why patients stay" say "microscopes".
- [ ] Full model name "ZEISS OPMI pico", or keep "Zeiss Pico"?
- [ ] Is admin@lynehamdentalcare.com.au checked regularly? It is the privacy contact and the form's fallback recipient.
- [ ] Is there a charge for patients' copies of their records? (privacy policy)
- [ ] Before and after photos (none on the site yet). Each needs consent and a "results vary" line.
- [ ] Blog articles: the content team to supply, or migrate selected old posts after an AHPRA review. `/blog/` is `noindex, follow` and out of the sitemap until then.
- [ ] Footer ABN (optional): "© 2026 Lyneham Dental Care. ABN 80 436 631 241. All rights reserved."
- [x] Client dashboard: added in v2.0.0 (`README-CMS.md`). Set it up before go-live (section 0).
- [ ] CDBS ages: the site says "aged 2 to 17". Check the current eligibility with Services Australia (it may now start from birth); then it is one change in Site Settings, CDBS ages.
- [ ] The launch date and time.
