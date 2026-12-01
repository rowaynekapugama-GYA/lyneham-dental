# Lyneham Dental Care: go-live runbook

Moving `lynehamdentalcare.com.au` from the old Drupal 7 site (built by Agileware) to this Vercel site. Updated 1 December 2026 for v1.8.0.

GYA does the switch. Nothing has been changed at the registrar, the DNS host or in Vercel's domains or settings. The docs folder is kept off the live site (`.vercelignore`).

- **Vercel project:** `lyneham-dental` (repo `rowaynekapugama-GYA/lyneham-dental`, deploys from `main`)
- **Preview address:** https://lyneham-dental.vercel.app
- **Primary host:** the apex `lynehamdentalcare.com.au`, with `www` sending a 308 to it. The old site's canonical tag is the apex, and Google indexes apex addresses, so this keeps what already ranks.

## What we need, in order

1. **The DNS host login** (or the person who manages it). We don't know yet whether it is Agileware, the registrar or someone else: `bash docs/check-golive.sh dns` names it (the `NS` lines and the whois registrar).
2. **Where email is hosted** for admin@lynehamdentalcare.com.au. The `MX` lines from the same check show it. See the warning in section 1.
3. **SMTP2GO access** for the practice's account, to verify the domain for the form's From address (section 3, step 2).
4. **The GTM container ID** from our team, when it is ready (section 6).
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
14. **GTM:** once our team has the container ID, set `GTM_ID` in `main.js` (section 6) and push.

### For two weeks

15. Watch for 404s in Vercel (project, Logs, filter by status 404) and in Search Console (Pages, Not found). Add a redirect in `vercel.json` for any old address that turns up, above the last rule (the trailing-slash rule must stay last).
16. Keep the old hosting for at least two weeks as a fallback, and longer if email lives there.

### Rollback

Put the apex A record and www record back to the old values from the saved DNS check. With a 300 second TTL it takes effect within minutes. Nothing in Vercel needs undoing; the domains can stay attached.

## 4. Old Drupal addresses

Every old address takes **one** redirect (301, or a single 308 where only a trailing slash is added) to a working page. The full map, with the reason for each, is in `docs/SEO-HANDOVER.md`.

How it works in `vercel.json`: the old-site redirects come first and match with or without a trailing slash (`{/}?`). The last rule adds the trailing slash to any other page address in one 308. Vercel's `trailingSlash` setting was removed in v1.8.0, because Vercel applies it **before** the redirects, which sent `/service/extractions` to `/service/extractions/` and then a 404. `/api/` and `/.well-known/` are left alone by the slash rule.

## 5. Indexing on preview and live

- `vercel.json` sends `X-Robots-Tag: noindex, nofollow` only when the host matches `*.vercel.app`. The preview and every deployment address stay out of Google; `lynehamdentalcare.com.au` doesn't match, so it's indexable from the moment it points at Vercel.
- Canonicals, Open Graph URLs and images, schema `url` and `item` addresses, `sitemap.xml` and `robots.txt` all use `https://lynehamdentalcare.com.au` already. There is no hard-coded `vercel.app` in any served file.
- Until the switch, link previews of the vercel.app address take their image from the live domain, which still serves Drupal, so shared preview links show no image. That fixes itself at the switch.

## 6. Tracking

`main.js`, at the top, `SITE.GTM_ID`. Empty means off: no tag loads. To turn it on, set it to the container ID (for example `GTM_ID: 'GTM-ABC1234',`), push, and GTM loads on every page. The existing `book_online` click event already goes into `window.dataLayer`, so a GTM trigger on the custom event `book_online` picks it up. The Content-Security-Policy already allows Google Tag Manager, GA4 and the Meta Pixel.

## 7. Security headers (production)

`vercel.json` sends `Strict-Transport-Security` (two years, no `includeSubDomains`, so a mail or webmail subdomain on plain http isn't affected), `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` and a `Content-Security-Policy` that allows Google Fonts, the Google Maps embed, the Zavy iframe, Google Tag Manager and GA4, the Meta Pixel and Vercel's preview toolbar. If a future tag is blocked, the browser console says "Refused to load ... Content Security Policy"; add its domain to the matching directive.

## 8. Open items

- [ ] How long is CCTV footage kept, and who can view it? (privacy policy)
- [ ] One microscope or more? The homepage Welcome, the Precision card (homepage and About) and About "Why patients stay" say "microscopes".
- [ ] Full model name "ZEISS OPMI pico", or keep "Zeiss Pico"?
- [ ] Is admin@lynehamdentalcare.com.au checked regularly? It is the privacy contact and the form's fallback recipient.
- [ ] Is there a charge for patients' copies of their records? (privacy policy)
- [ ] Before and after photos (none on the site yet). Each needs consent and a "results vary" line.
- [ ] Blog articles: the content team to supply, or migrate selected old posts after an AHPRA review. `/blog/` is `noindex, follow` and out of the sitemap until then.
- [ ] Footer ABN (optional): "© 2026 Lyneham Dental Care. ABN 80 436 631 241. All rights reserved."
- [ ] Client dashboard: this static site has none, so every change goes through GYA (see README).
- [ ] The launch date and time.
