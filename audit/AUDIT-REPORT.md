# Lyneham Dental Care v2.0.0: staging audit

1 December 2026. Repo `rowaynekapugama-GYA/lyneham-dental`, an update to the existing repo (v1.8.0, `b6463ad`). Tested against the production build (`npm run build`, then `next start`) in GYA's workspace, with a local Postgres for the dashboard, a mock SMTP2GO and a mock deploy hook. The live staging address could not be crawled from the workspace (only its homepage could be fetched), so every check here was run on the same build Vercel will make; repeat the "Dashboard checks on staging" in `docs/GO-LIVE.md` once the variables are set.

Raw results are in `audit/data/` and the screenshots in `audit/screens/` (every page at 390 and 1440 px) and `docs/screenshots/` (the dashboard).

## Verdict

**READY FOR VERCEL SETUP.** The public site is byte for byte v1.8.0, every old address and header behaves as before, and the dashboard passed the full browser drive. What is left is setup in Vercel (stores, variables, deploy hook, first login, Import) and the carried-over open items (section 14), none of which blocks the setup.

## 0. Starting state

- GitHub `main`: `b6463ad` (v1.8.0, "launch: SEO, redirects, schema, sitemap, headers and go-live runbook"). No `cms` branch existed.
- The preview (`https://lyneham-dental.vercel.app/`) served v1.8.0: the homepage had the new share image and the Twitter card.
- Stack: static HTML (41 pages and a 404), `vercel.json` (42 redirect rules, headers and the CSP), `api/enquiry.js` (SMTP2GO), `main.js` with an empty `GTM_ID`, Vercel preset "Other", no build step, no dashboard.

## 1. Page inventory

41 pages and the 404 page. "Editable" is from the dashboard's coverage check: visible words (and photos) on the page that can be changed by clicking, out of all of them; practice details count as editable through their Site Settings chip, and the menu (part of the design) is not counted.

| Path | Status | Title (length) | Description (length) | H1 | Canonical | In sitemap | Editable | Notes |
|---|---|---|---|---|---|---|---|---|
| `/` | 200 | Lyneham Dental Care \| Trusted Dentists in Lyneham, Canberra (59) | 158 | Everyday dentistry, done really well | self | yes | 144/144 words, 12/12 photos |  |
| `/about-us/` | 200 | About Lyneham Dental Care \| Family-Owned Practice, Canberra (59) | 153 | A practice Canberra has trusted for over thirty years | self | yes | 112/112 words, 9/9 photos |  |
| `/blog/` | 200 | Dental Health Blog \| Lyneham Dental Care, Canberra (50) | 141 | News and advice from our team | self | no | 56/56 words, 3/3 photos | robots: noindex, follow |
| `/book-online/` | 200 | Book Online \| Lyneham Dental Care, Lyneham, Canberra (52) | 144 | Book your appointment | self | yes | 52/52 words, 1/1 photos |  |
| `/contact/` | 200 | Contact Us \| Lyneham Dental Care, Lyneham, Canberra (51) | 150 | Contact us | self | yes | 94/94 words, 3/3 photos |  |
| `/dentist-ainslie/` | 200 | Dentist Near Ainslie \| Lyneham Dental Care, Canberra (52) | 159 | Gentle dental care for Ainslie | self | yes | 112/112 words, 7/7 photos |  |
| `/dentist-braddon/` | 200 | Dentist Near Braddon \| Lyneham Dental Care, Canberra (52) | 163 | Considered dental care near Braddon | self | yes | 112/112 words, 7/7 photos |  |
| `/dentist-dickson/` | 200 | Dentist Near Dickson \| Lyneham Dental Care, Canberra (52) | 162 | Trusted dental care, close to Dickson | self | yes | 111/111 words, 7/7 photos |  |
| `/dentist-downer/` | 200 | Dentist Near Downer \| Lyneham Dental Care, Canberra (51) | 141 | Trusted dental care, close to Downer | self | yes | 112/112 words, 7/7 photos |  |
| `/dentist-oconnor/` | 200 | Dentist Near O’Connor \| Lyneham Dental Care, Canberra (53) | 149 | Trusted dental care for O’Connor | self | yes | 112/112 words, 7/7 photos |  |
| `/dentist-watson/` | 200 | Dentist Near Watson \| Lyneham Dental Care, Canberra (51) | 164 | Trusted dental care near Watson | self | yes | 111/111 words, 7/7 photos |  |
| `/fees-and-payment-options/` | 200 | Fees & Payment Options \| Lyneham Dental Care, Canberra (54) | 164 | Fees and payment options | self | yes | 76/76 words, 3/3 photos |  |
| `/our-team/` | 200 | Our Team \| The Dentists of Lyneham Dental Care, Canberra (56) | 151 | The people behind your care | self | yes | 84/84 words, 7/7 photos |  |
| `/our-team/dr-hung-ting-lin/` | 200 | Dr Hung-Ting Lin \| Dentist \| Lyneham Dental Care, Canberra (58) | 146 | Dr Hung-Ting Lin | self | yes | 77/77 words, 6/6 photos |  |
| `/our-team/dr-kaitlyn-beers/` | 200 | Dr Kaitlyn Beers \| Dentist \| Lyneham Dental Care, Canberra (58) | 149 | Dr Kaitlyn Beers | self | yes | 77/77 words, 6/6 photos |  |
| `/our-team/dr-patrick-huang/` | 200 | Dr Patrick Huang \| Principal Dentist \| Lyneham Dental Care (58) | 147 | Dr Patrick Huang | self | yes | 77/77 words, 6/6 photos |  |
| `/our-team/dr-teresa-viengkhou/` | 200 | Dr Teresa Viengkhou \| Dentist \| Lyneham Dental Care, Canberra (61) | 155 | Dr Teresa Viengkhou | self | yes | 77/77 words, 6/6 photos |  |
| `/patient-information/` | 200 | Patient Information \| Lyneham Dental Care, Canberra (51) | 158 | Information for our patients | self | yes | 84/84 words, 3/3 photos |  |
| `/privacy-policy/` | 200 | Privacy Policy and Health Records \| Lyneham Dental Care (55) | 149 | Privacy policy | self | yes | 130/130 words, 1/1 photos |  |
| `/services/` | 200 | Our Dental Services \| Lyneham Dental Care, Canberra (51) | 152 | Considered care for every smile | self | yes | 104/104 words, 8/8 photos |  |
| `/services/cosmetic/` | 200 | Cosmetic Dentistry \| Lyneham Dental Care, Canberra (50) | 166 | Cosmetic dentistry | self | yes | 74/74 words, 6/6 photos |  |
| `/services/cosmetic/clear-aligners/` | 200 | Clear Aligners \| Lyneham Dental Care, Canberra (46) | 160 | Clear aligners | self | yes | 93/93 words, 6/6 photos |  |
| `/services/cosmetic/teeth-whitening/` | 200 | Teeth Whitening \| Lyneham Dental Care, Canberra (47) | 142 | Teeth whitening | self | yes | 106/106 words, 6/6 photos |  |
| `/services/cosmetic/veneers/` | 200 | Porcelain Veneers \| Lyneham Dental Care, Canberra (49) | 163 | Porcelain veneers | self | yes | 97/97 words, 6/6 photos |  |
| `/services/general/` | 200 | General Dentistry \| Lyneham Dental Care, Canberra (49) | 157 | General dentistry | self | yes | 79/79 words, 8/8 photos |  |
| `/services/general/dental-emergencies/` | 200 | Emergency Dentist \| Lyneham Dental Care, Canberra (49) | 149 | Emergency dental care | self | yes | 100/100 words, 7/7 photos |  |
| `/services/general/extractions/` | 200 | Tooth Extractions \| Lyneham Dental Care, Canberra (49) | 143 | Tooth extractions | self | yes | 99/99 words, 7/7 photos |  |
| `/services/general/fillings/` | 200 | Tooth-Coloured Fillings \| Lyneham Dental Care, Canberra (55) | 152 | Tooth-coloured fillings | self | yes | 97/97 words, 7/7 photos |  |
| `/services/general/grinding-clenching-tmj/` | 200 | Teeth Grinding, Clenching & Jaw Pain \| Lyneham Dental Care (58) | 152 | Teeth grinding, clenching and jaw concerns | self | yes | 102/102 words, 8/8 photos |  |
| `/services/general/snoring-mandibular-advancement-splint/` | 200 | Snoring Appliances (MAS) \| Lyneham Dental Care, Canberra (56) | 154 | Snoring and mandibular advancement splints | self | yes | 105/105 words, 7/7 photos |  |
| `/services/preventative/` | 200 | Preventative Dentistry \| Lyneham Dental Care, Canberra (54) | 154 | Preventative care | self | yes | 76/76 words, 7/7 photos |  |
| `/services/preventative/check-up-and-clean/` | 200 | Dental Check-up & Clean \| Lyneham Dental Care, Canberra (55) | 154 | Examinations and professional cleaning | self | yes | 93/93 words, 6/6 photos |  |
| `/services/preventative/childrens-dentistry/` | 200 | Children's Dentistry \| Lyneham Dental Care, Canberra (52) | 145 | Caring for younger smiles | self | yes | 97/97 words, 6/6 photos |  |
| `/services/preventative/fissure-sealants/` | 200 | Fissure Sealants \| Lyneham Dental Care, Canberra (48) | 150 | Fissure sealants | self | yes | 94/94 words, 6/6 photos |  |
| `/services/preventative/mouthguards/` | 200 | Custom Sports Mouthguards \| Lyneham Dental Care, Canberra (57) | 162 | Custom mouthguards | self | yes | 94/94 words, 6/6 photos |  |
| `/services/restorative/` | 200 | Restorative Dentistry \| Lyneham Dental Care, Canberra (53) | 139 | Restorative dentistry | self | yes | 79/79 words, 8/8 photos |  |
| `/services/restorative/cerec-one-visit-crowns/` | 200 | Single-Visit Crowns (CEREC) \| Lyneham Dental Care, Canberra (59) | 166 | Single-visit ceramic crowns | self | yes | 96/96 words, 6/6 photos |  |
| `/services/restorative/crowns-and-bridges/` | 200 | Dental Crowns & Bridges \| Lyneham Dental Care, Canberra (55) | 147 | Crowns and bridges | self | yes | 96/96 words, 6/6 photos |  |
| `/services/restorative/implant-restorations/` | 200 | Implant Restorations \| Lyneham Dental Care, Canberra (52) | 150 | Implant restorations | self | yes | 95/95 words, 6/6 photos |  |
| `/services/restorative/inlays-and-onlays/` | 200 | Inlays & Onlays \| Lyneham Dental Care, Canberra (47) | 155 | Inlays and onlays | self | yes | 96/96 words, 6/6 photos |  |
| `/services/restorative/root-canal-treatment/` | 200 | Root Canal Treatment \| Lyneham Dental Care, Canberra (52) | 136 | Root canal treatment | self | yes | 101/101 words, 7/7 photos |  |
| any unknown address (404 page) | 404 | Page Not Found, kept as approved | n/a | one | `/404/` (as approved) | no | 48/48 words, 1/1 photos | robots: noindex, follow; branded |

## 2. Orphans, the 404 and placeholders

- **Orphans:** none. Every page is linked from at least one other page.
- **404:** any unknown address gets the branded "Page not found" page with a real **404** status (`noindex, follow`), at the address typed. Also for unknown files (`/images/nope.webp`, `/.well-known/...`).
- **Placeholders:** one, carried over from v1.8.0: "Map of 45 Hall Street, Lyneham loads here when online." sits behind the Google map on the homepage, Contact and the six suburb pages. Visitors only see it if the map fails to load. It is editable in the dashboard now. No lorem ipsum, TBC, TODO or test wording anywhere.

## 3. Responsive

Every page (and the 404) at 320, 375, 390, 414, 768, 1024, 1280, 1440 and 1920 px, and phone landscape 844 x 390: **no sideways scroll** and **no clipped text** on any page at any size. The menu opens and Esc closes it at every width (mobile menu below the desktop breakpoint, dropdowns above). Screenshots of every page at 390 and 1440 px: `audit/screens/`.

## 4. Buttons and links

- Every link on every page checked: 4,527 links, 41 internal targets, **no broken links, no redirect chains**.
- **Phone links:** 279 `tel:` links; all practice ones are `tel:0262491785` ((02) 6249 1785). The only other numbers are on the privacy policy: the ACT Human Rights Commission (02 6205 2222) and the OAIC (1300 363 992), which are meant to be there.
- **Book buttons:** 206, all to `/book-online/` (wording: "Book an appointment" 146, "Book" 41, "Book a consultation" 10, "Book with our team" 8, "Book online" 1).
- **No links to `vercel.app`** and **none to old Drupal addresses**.
- External links: Zavy, Google Maps, and on the privacy policy the ACT Human Rights Commission and the OAIC.
- Every button clicked on desktop (83) and mobile (42): menus, the mobile menu, FAQs, form buttons. No errors. One note, unchanged from v1.8.0 (same code): on desktop the Services and Our Team dropdowns open on hover, so a mouse click straight after the hover closes them again; by keyboard (Enter, Esc) they work as expected.
- Contact form through the page (mock SMTP2GO): the success message shows ("Thank you. We have received your enquiry and will be in touch soon."), and an empty form is stopped by the browser's own checks.

## 5. Assets

- Every image, icon, font file reference, script and stylesheet is served from the repo (`public/`). The only other hosts in the pages: Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`, as approved), the Google Maps embed (`www.google.com`), the Zavy booking page, and Google Tag Manager in `main.js` (loads only once a container ID is set). New dashboard uploads go to Vercel Blob (public, Sydney).
- **Images over 300 KB: none.** No local asset reference is missing.

## 6. Forms (against a mock SMTP2GO)

- `/api/enquiry` keeps its address, checks and replies: 200 when sent, 400 for missing details ("Please complete name, phone, email and the privacy consent."), 500 with no API key ("Email is not configured."), 502 when SMTP2GO refuses, 405 for GET, 200 and nothing sent for the honeypot.
- The email goes to `ENQUIRY_TO` (or Site Settings, Enquiry recipients, GYA only), else admin@lynehamdentalcare.com.au and **rowayne@gyaclients.com**, from `SENDER_EMAIL`, with `Reply-To` the patient's email.
- **Logged:** every submission is saved to Enquiries with its form name ("Contact form"), whether the email went through or not, and the email status. Nothing submitted is written to the logs, and enquiries never reach analytics (Tag Manager is not on the dashboard).

## 7. The v1.8.0 SEO items, retested

| Item | v1.8.0 | v2.0.0 |
|---|---|---|
| Old Drupal addresses: one 301 each, with or without a slash | yes | yes (section 8) |
| Trailing slash: one 308, never on `/api/` or `/.well-known/` | yes | yes (also never on `/admin`, `/cms`) |
| Pages answering 200 | 41 | 41 |
| One H1 per page | yes | yes |
| Self-referencing apex canonical | 41 | 41 |
| Titles and descriptions | as approved | identical |
| Open Graph image (1200 x 630 JPEG, absolute) and Twitter card | every page | every page |
| `og:url` equals the canonical | yes | yes |
| Schema: Dentist (identical) / FAQPage / BreadcrumbList | 8 / 23 / 40 | 8 / 23 / 40, FAQ schema matches the questions on the page |
| Sitemap: addresses, real lastmod, all 200 and indexable | 40 | 40 (same file, byte for byte) |
| `/blog/` noindex, follow and out of the sitemap (no articles) | yes | yes, and now automatic: on again when the first post is published |
| `robots.txt` | `Disallow: /api/` | also `Disallow: /admin/` and `/cms/` (planned) |
| `X-Robots-Tag: noindex` on `*.vercel.app` only | yes | yes, plus `/admin`, `/cms` and `/api` |
| HSTS (no includeSubDomains) and the public CSP | yes | identical, no CSP violations on any page |
| GTM slot, off while empty | in `main.js` | in Site Settings (GYA only), off while empty, never in the dashboard |

Every public page was compared with the v1.8.0 file: **42 of 42 identical** (`npm run qa:parity`). Headers were compared on 12 addresses on both the live and staging host names: **no differences**.

## 8. The 43 old addresses

From the v1.8.0 map. Tested on the production build: each lands on a working page in **one** hop. "Kind": same = the address still exists, before = redirected since v1.7, added = added in v1.8.0.

| # | Old address | Kind (v1.8.0 map) | Answer | Lands on | Final | Hops | With a trailing slash |
|---|---|---|---|---|---|---|---|
| 1 | `/` | same | 200 | `/` | 200 | 0 |  |
| 2 | `/about-us` | same | 308 | `/about-us/` | 200 | 1 | 200 |
| 3 | `/services` | same | 308 | `/services/` | 200 | 1 | 200 |
| 4 | `/patient-information` | same | 308 | `/patient-information/` | 200 | 1 | 200 |
| 5 | `/contact` | same | 308 | `/contact/` | 200 | 1 | 200 |
| 6 | `/service/preventative-care` | before | 301 | `/services/preventative/check-up-and-clean/` | 200 | 1 | 301 /services/preventative/check-up-and-clean/ |
| 7 | `/service/childrens-dentistry` | before | 301 | `/services/preventative/childrens-dentistry/` | 200 | 1 | 301 /services/preventative/childrens-dentistry/ |
| 8 | `/service/cosmetic-enhancements` | before | 301 | `/services/cosmetic/` | 200 | 1 | 301 /services/cosmetic/ |
| 9 | `/service/tooth-reconstruction-cerec-one-visit-dentistry` | before | 301 | `/services/restorative/cerec-one-visit-crowns/` | 200 | 1 | 301 /services/restorative/cerec-one-visit-crowns/ |
| 10 | `/service/root-canal-treatment` | before | 301 | `/services/restorative/root-canal-treatment/` | 200 | 1 | 301 /services/restorative/root-canal-treatment/ |
| 11 | `/service/grinding-and-temporomandibular-joint-dysfunction` | before | 301 | `/services/general/grinding-clenching-tmj/` | 200 | 1 | 301 /services/general/grinding-clenching-tmj/ |
| 12 | `/service/extractions` | before | 301 | `/services/general/extractions/` | 200 | 1 | 301 /services/general/extractions/ |
| 13 | `/service/emergency-dentist-our-canberra-patients` | before | 301 | `/services/general/dental-emergencies/` | 200 | 1 | 301 /services/general/dental-emergencies/ |
| 14 | `/node/64` | before | 301 | `/services/preventative/check-up-and-clean/` | 200 | 1 | 301 /services/preventative/check-up-and-clean/ |
| 15 | `/node/68` | before | 301 | `/services/preventative/childrens-dentistry/` | 200 | 1 | 301 /services/preventative/childrens-dentistry/ |
| 16 | `/node/65` | before | 301 | `/services/cosmetic/` | 200 | 1 | 301 /services/cosmetic/ |
| 17 | `/node/19` | before | 301 | `/services/restorative/cerec-one-visit-crowns/` | 200 | 1 | 301 /services/restorative/cerec-one-visit-crowns/ |
| 18 | `/node/66` | before | 301 | `/services/restorative/root-canal-treatment/` | 200 | 1 | 301 /services/restorative/root-canal-treatment/ |
| 19 | `/node/70` | before | 301 | `/services/general/grinding-clenching-tmj/` | 200 | 1 | 301 /services/general/grinding-clenching-tmj/ |
| 20 | `/node/67` | before | 301 | `/services/general/extractions/` | 200 | 1 | 301 /services/general/extractions/ |
| 21 | `/node/71` | before | 301 | `/services/general/dental-emergencies/` | 200 | 1 | 301 /services/general/dental-emergencies/ |
| 22 | `/node/(any other number)` (tested `/node/1234`) | before | 301 | `/` | 200 | 1 | 301 / |
| 23 | `/our-team-dr-patrick-huang` | before | 301 | `/our-team/dr-patrick-huang/` | 200 | 1 | 301 /our-team/dr-patrick-huang/ |
| 24 | `/our-team-dr-hung-ting-lin` | before | 301 | `/our-team/dr-hung-ting-lin/` | 200 | 1 | 301 /our-team/dr-hung-ting-lin/ |
| 25 | `/our-team-dr-kaitlyn-beers` | before | 301 | `/our-team/dr-kaitlyn-beers/` | 200 | 1 | 301 /our-team/dr-kaitlyn-beers/ |
| 26 | `/our-team-dr-teresa-viengkhou` | before | 301 | `/our-team/dr-teresa-viengkhou/` | 200 | 1 | 301 /our-team/dr-teresa-viengkhou/ |
| 27 | `/news` | before | 301 | `/blog/` | 200 | 1 | 301 /blog/ |
| 28 | `/rss.xml` | before | 301 | `/blog/` | 200 | 1 |  |
| 29 | `/portfolio` | before | 301 | `/services/` | 200 | 1 | 301 /services/ |
| 30 | `/smile-gallery` | before | 301 | `/` | 200 | 1 | 301 / |
| 31 | `/news/history-lyneham-dental-care` | added | 301 | `/about-us/` | 200 | 1 | 301 /about-us/ |
| 32 | `/news/retired-team-members` | added | 301 | `/our-team/` | 200 | 1 | 301 /our-team/ |
| 33 | `/news/your-safety-our-first-priority` | added | 301 | `/about-us/` | 200 | 1 | 301 /about-us/ |
| 34 | `/news/important-information-lyneham-dental-care` | added | 301 | `/patient-information/` | 200 | 1 | 301 /patient-information/ |
| 35 | `/news/(any other post)` (tested `/news/some-post`) | before | 301 | `/blog/` | 200 | 1 | 301 /blog/ |
| 36 | `/node` | added | 301 | `/` | 200 | 1 | 301 / |
| 37 | `/tags/dentist-lyneham-canberra` | added | 301 | `/` | 200 | 1 | 301 / |
| 38 | `/taxonomy/term/(any)` (tested `/taxonomy/term/9`) | added | 301 | `/` | 200 | 1 | 301 / |
| 39 | `/user, /user/(any)` (tested `/user`) | added | 301 | `/` | 200 | 1 | 301 / |
| 40 | `/comment/(any)` (tested `/comment/5`) | added | 301 | `/` | 200 | 1 | 301 / |
| 41 | `/search, /search/(any)` (tested `/search`) | added | 301 | `/` | 200 | 1 | 301 / |
| 42 | `/sites/default/files/images/max.jpg` | added | 301 | `/` | 200 | 1 |  |
| 43 | `/sites/default/files/(any file)` (tested `/sites/default/files/a/b.pdf`) | added | 301 | `/` | 200 | 1 |  |

Compared with v1.8.0 on Vercel's own route compiler (`@vercel/routing-utils`), over 345 addresses (every page with and without the slash, `index.html`, query strings, every old address with and without the slash and in capitals, files, unknown addresses): identical except
- old addresses typed in **capitals** now redirect like the lower-case ones. Vercel matches redirect rules without regard to capitals unless told otherwise, so this is most likely what v1.8.0 did on Vercel too; GYA's local copy of the router compared case-sensitively;
- `main.js` and `robots.txt`, the two planned changes;
- `/api/enquiry` answers 405 to a GET (the local v1.8.0 copy had no functions; on Vercel it was 405 too).

## 9. Titles and descriptions outside the usual lengths

Unchanged from v1.8.0 (wording is the client's; nothing was rewritten). They can now be adjusted in the dashboard's SEO screen, which flags them as "Worth a look".

Titles outside about 50 to 60 characters (9):
- `/our-team/dr-teresa-viengkhou/`: 61, "Dr Teresa Viengkhou | Dentist | Lyneham Dental Care, Canberra"
- `/services/cosmetic/clear-aligners/`: 46, "Clear Aligners | Lyneham Dental Care, Canberra"
- `/services/cosmetic/teeth-whitening/`: 47, "Teeth Whitening | Lyneham Dental Care, Canberra"
- `/services/cosmetic/veneers/`: 49, "Porcelain Veneers | Lyneham Dental Care, Canberra"
- `/services/general/`: 49, "General Dentistry | Lyneham Dental Care, Canberra"
- `/services/general/dental-emergencies/`: 49, "Emergency Dentist | Lyneham Dental Care, Canberra"
- `/services/general/extractions/`: 49, "Tooth Extractions | Lyneham Dental Care, Canberra"
- `/services/preventative/fissure-sealants/`: 48, "Fissure Sealants | Lyneham Dental Care, Canberra"
- `/services/restorative/inlays-and-onlays/`: 47, "Inlays & Onlays | Lyneham Dental Care, Canberra"

Descriptions outside about 140 to 160 characters (10):
- `/dentist-braddon/`: 163
- `/dentist-dickson/`: 162
- `/dentist-watson/`: 164
- `/fees-and-payment-options/`: 164
- `/services/cosmetic/`: 166
- `/services/cosmetic/veneers/`: 163
- `/services/preventative/mouthguards/`: 162
- `/services/restorative/`: 139
- `/services/restorative/cerec-one-visit-crowns/`: 166
- `/services/restorative/root-canal-treatment/`: 136

## 10. Lighthouse (mobile), compared with v1.8.0

Run in the workspace against both builds (v1.8.0 on a copy of Vercel's static serving, v2.0.0 on `next start`), so the absolute numbers are indicative. Performance / Accessibility / Best Practices / SEO:

| Page | v1.8.0 | v2.0.0 |
|---|---|---|
| Home | 93 / 100 / 96 / 100 | 96 / 100 / 96 / 100 |
| Extractions | 98 / 100 / 96 / 100 | 99 / 100 / 96 / 100 |
| Contact | 86 / 100 / 96 / 100 | 90 / 100 / 96 / 100 |
| Book Online | 98 / 100 / 96 / 100 | 99 / 100 / 96 / 100 |
| Dentist Near Dickson (suburb page) | 98 / 100 / 96 / 100 | 99 / 100 / 96 / 100 |
| Dr Patrick Huang (dentist profile) | 95 / 100 / 96 / 100 | 97 / 100 / 96 / 100 |

The pages are the same files; the small gains are Next.js compressing them. Best Practices is 96 only because Google Fonts cannot load in the workspace (as in v1.8.0).

## 11. Accessibility, keyboard and console

- **axe** (WCAG 2.1 A and AA) on all 42 pages: two findings, both in the approved design and unchanged since v1.8.0:
  - Contact: the "privacy policy" link in the form's consent line is told apart from the text by colour only (`link-in-text-block`). Suggest underlining it, as was done for the FAQ links in v1.8.0. Not changed here (the design is locked).
  - The 404 page: the large "404" numeral fails colour contrast (decorative; the message under it passes).
- **Keyboard:** the first Tab is "Skip to content"; focus is visible; the menu, the dropdowns and the mobile menu open with Enter and close with Esc; the Tab order follows the page.
- **Console:** no errors on any page at any size (other than the 404 page's own 404 status). **No Content-Security-Policy violations.** The Zavy booking frame resizes itself at 390 and 1440 px.

## 12. Facts check

On all 41 pages, in the header, footer and schema: 02 6249 1785 (`tel:0262491785`, schema `+61 2 6249 1785`), admin@lynehamdentalcare.com.au, 45 Hall Street, Lyneham ACT 2602 (at the Lyneham Shops), Monday to Friday, 8.30am to 5.30pm. The eight Dentist schema blocks are identical (opening hours, `areaServed` Canberra, accepting new patients, map). ABN 80 436 631 241 on the privacy policy; CDBS "aged 2 to 17" on Children's Dentistry and Fees. Team on Our Team in the approved order: Dr Patrick Huang, Dr Kaitlyn Beers, Dr Hung-Ting Lin, Dr Teresa Viengkhou, each with their own profile page; only dentists are pictured. Nothing differs between pages. All of these now come from Site Settings (the shaded chips), so they stay consistent when changed.

The site names no health funds (only HICAPS claims), so there is no health funds setting: one would save but change nothing.

## 13. AHPRA scan (flagged only, nothing rewritten)

No testimonials, reviews, "pain-free", "painless", "expert", "leading", "number one" or urgency wording on any page, in the dashboard or the docs. A word scan finds these uses of "best" and "guarantee" in the approved wording. None is a claim about the practice; listed so the practice can decide (`data/ahpra-flagged.json`):

| Page | Wording | Note |
|---|---|---|
| Emergency Dentist | "acting quickly gives the best chance of a good outcome" | advice, low risk |
| Emergency Dentist | "We can advise on the best course and arrange to see you" | advice, low risk |
| Emergency Dentist | "will do our best to see you as soon as possible" | effort, not a claim |
| Teeth Grinding | "gives us the best chance of protecting your teeth" | advice, low risk |
| Snoring | "The best starting point is a consultation" | advice, low risk |
| Crowns and Bridges | "the best starting point is a consultation" | advice, low risk |
| Single-Visit Crowns | "Where CEREC is not the best choice for your particular tooth" | about suitability |
| Veneers | "depending on what will achieve the best result for your situation" | low risk |
| Inlays and Onlays | "it offers the best of both worlds" | an idiom about the treatment; the practice may prefer to reword |
| Fissure Sealants | "they are not a guarantee against decay" | says there is no guarantee |

The blog editor carries the AHPRA reminder at the top, and `docs/HOW-TO-UPDATE.md` repeats the rules for the practice.

## 14. Open items (carried over, plus new)

- [ ] **Vercel setup for the dashboard** (README-CMS.md, GO-LIVE.md section 0): Neon and Blob stores, variables, deploy hook, first login, Import, the practice's editor login(s).
- [ ] **CDBS ages:** the site says "aged 2 to 17". Check the current eligibility with Services Australia (it may now start from birth). One change in Site Settings, CDBS ages.
- [ ] **Map fallback text** "Map of 45 Hall Street, Lyneham loads here when online." (only seen if the map fails). Now editable.
- [ ] **Book Online's HTML** has a stray second `</main>` and an extra blank line before the footer (harmless, in the approved file, kept byte for byte).
- [ ] Contact: underline the privacy policy link in the consent line (axe), if the practice agrees.
- [ ] 9 titles and 10 descriptions outside the usual lengths (section 9), for the SEO team.
- [ ] CCTV retention and who can view the footage (privacy policy).
- [ ] One microscope or more, and the "ZEISS OPMI pico" name.
- [ ] Whether admin@ is monitored (privacy contact and form fallback).
- [ ] Records copy fee (privacy policy).
- [ ] Before and after photos (none yet; each needs consent and a "results vary" line). There is no Before & After screen, as the site has no gallery.
- [ ] Blog articles: the content team to supply them; the first published post switches the blog on. "History of Lyneham Dental Care" was not migrated.
- [ ] Optional footer ABN.
- [ ] Go-live date; DNS host and where email lives (`check-golive.sh dns`); SMTP2GO sender domain; GTM container ID (now in Site Settings); Search Console and the Business Profile.
- [ ] npm audit: Next.js 15.4.11 advisories (section 16). A GYA-wide Next.js update, tested on a preview first.
- [x] Client dashboard (v1.8.0 open item): done in v2.0.0.

## 15. The dashboard (Verification list of the spec)

A Playwright drive of every function in the spec's Verification list (`tools/qa/dashboard_e2e.py`), on the production build with a fresh database: **88 of 88 checks passed.** Test edits were put back with Reset from files afterwards.

| Check | Result | Detail |
|---|---|---|
| first login screen while ALLOW_FIRST_USER is on and there are no users | pass |  |
| Payload's /cms/create-first-user stays 404 | pass | 404 |
| first login creates a GYA admin and signs in | pass |  |
| a second "first login" is refused | pass | 409 |
| wrong password shows a plain message | pass | That email or password is not right. Please try again. |
| sign in works | pass |  |
| sidebar order matches SCOFIS (no Before & After) | pass | Dashboard, Pages, Blog Posts, Media Library, Team, Enquiries, SEO, Site Settings, Redirects, Users |
| sidebar foot: View website, Signed in as, Sign out | pass |  |
| top bar: practice name, View site, avatar and role | pass |  |
| Import missing content copies every page into the dashboard | pass | 42 pages |
| amber notice: changes not on the website yet | pass |  |
| notice about the publish hook is absent when PUBLISH_HOOK_URL is set | pass |  |
| quick actions: three cards | pass |  |
| Pages are grouped | pass | Main pages, Treatments and services, Team, Suburb pages, Legal and practice information, Shared parts |
| Header, menu and footer listed separately | pass |  |
| page search | pass |  |
| coverage: every visible text and photo on all 42 pages is editable by clicking (or a Site Settings chip, the menu or the blog cards) | pass |  |
| editor top bar: Pages, page name, Desktop / Mobile, saved state, Preview, View, Save changes | pass | Pages / Tooth Extractions / Desktop / Mobile / All changes saved / Preview / View / Save changes |
| right panel tabs: Content / SEO / Sections / Settings | pass | Content, SEO, Sections, Settings |
| help card wording exactly as the spec | pass | Click any text on the page to edit it in place. Click any photo to replace it. Click a button or link, then Ch |
| PHOTOS ON THIS PAGE (N) | pass |  |
| typing marks the page "Unsaved changes" | pass |  |
| the selected wording shows in the panel | pass |  |
| leaving with unsaved edits asks first (sidebar) | pass | You have unsaved changes. Leave without saving? |
| leaving with unsaved edits asks first (Pages button) | pass |  |
| still in the editor after Cancel | pass |  |
| edit text saved, accent word kept | pass | Tooth <em>extractions today</em> |
| a link shows the "Change link" chip | pass |  |
| change a link: saved | pass | s1/f1 -> /contact/ |
| a click on the hero (under its shade) opens Choose a photo | pass |  |
| the new photo shows on the page at once | pass | /api/media/file/test-photo.webp |
| replace a photo: saved with its Media Library id, new address and description | pass | {"src": "/api/media/file/test-photo.webp", "alt": "A family smiling together at the practice (test)", "media": |
| "Put back the original photo" is offered | pass |  |
| original photo back on the page | pass |  |
| Mobile shows a 390 px page | pass | 390px |
| Sections tab lists every section by name | pass | 8 sections |
| Desktop shows a 1280 px page | pass | 1280px |
| the eye switch hides a section | pass |  |
| a card can be copied (added) | pass | 5 -> 6 |
| a card can be removed | pass |  |
| drag to reorder sections | pass |  |
| Sections changes saved (hidden section, new order) | pass | ['s1', 's3', 's2', 's4', 's5', 's6', 's7', 's8'] |
| SEO tab: counts, verdict and Google preview | pass |  |
| SEO tab: canonical is shown to GYA | pass |  |
| Settings tab: earlier versions kept | pass | 3 versions |
| restore an earlier version of a page | pass |  |
| a practice detail is a shaded chip that says it is changed in Site Settings | pass |  |
| clicking the menu says where it is changed | pass |  |
| Preview opens the page as it will look | pass |  |
| Tag Manager never loads in the preview | pass |  |
| View opens the live page | pass | http://localhost:3000/ |
| footer words edited from a page are saved for every page | pass |  |
| Header, menu and footer editor shows the footer change, sections not editable | pass |  |
| Site Settings flow everywhere (chips, tel links, schema) | pass |  |
| GYA-only settings shown to GYA | pass |  |
| media upload | pass | 2 photos |
| uploads are saved as WebP, at most 2400 px | pass | image/webp 1200x800 |
| Replace everywhere swaps the file behind the same library photo | pass | http://localhost:3000/api/media/file/test-photo-2.webp -> http://localhost:3000/api/media/file/test-photo-1.we |
| AHPRA reminder at the top of the blog editor | pass |  |
| blog post created and published | pass | looking-after-your-teeth-over-the-holidays-test |
| post preview renders with the site design | pass |  |
| Blog Posts list: All, Published, Drafts and search | pass |  |
| unpublish | pass |  |
| publish again from the list | pass |  |
| an enquiry is emailed through SMTP2GO | pass | status 200, to ['admin@lynehamdentalcare.com.au', 'rowayne@gyaclients.com'] |
| the email keeps the Reply-To header | pass |  |
| an enquiry is logged with its form name | pass |  |
| a bad submission gets the same 400 as v1.8.0 | pass |  |
| the honeypot quietly ignores bots | pass |  |
| Not followed up list | pass |  |
| Download for Excel (CSV) | pass |  |
| SEO screen: every page and post with verdicts | pass |  |
| SEO Edit pop-up | pass | 19 worth a look |
| Publish website fires the deploy hook | pass |  |
| after publishing: up to date, with when and by whom | pass |  |
| add a user with a temporary password | pass |  |
| Redirects: add (GYA only) | pass |  |
| a temporary password must be changed at the next sign in | pass |  |
| editor: no Redirects or Users in the sidebar | pass | Dashboard, Pages, Blog Posts, Media Library, Team, Enquiries, SEO, Site Settings |
| editor: no import tools | pass |  |
| editor: /admin/users refused | pass |  |
| editor: /admin/redirects refused | pass |  |
| editor: /cms refused | pass |  |
| editor: import API refused | pass | 403 |
| editor: GYA-only settings hidden | pass |  |
| editor: GYA-only settings cannot be changed through the API | pass |  |
| editor: canonical is GYA only | pass |  |
| console errors on dashboard pages (fonts blocked in the test sandbox ignored) | pass |  |

## 16. Builds and parity

- `npm run typecheck` (`tsc --noEmit`, after the render step that writes the route list it reads): clean.
- A clean `npm ci && npm run build` from the exact tree being pushed: passes, and its 42 pages, `sitemap.xml` and the 404 page are byte for byte the v1.8.0 files.
- The same site from four builds: no database, an empty database (migrated, nothing imported), a freshly imported database, and the test database after Reset from files: **identical** `public/` and `content/` in all four.
- A build from the test database with edits (phone, footer, a page, a link, a published post, a redirect) put every edit everywhere it belongs: the phone in every page, `tel:` link and the schema; the post on `/blog/`, at `/blog/<address>/` with Article schema, in the sitemap with `/blog/`, and the noindex gone from `/blog/`. Unpublishing it put `/blog/` back to `noindex, follow` and out of the sitemap.
- Seed then pull: zero differences in `content/` (JSON diff).
- Editor parity: every page in the editor, with the editing marks removed, is byte for byte the built page (`npm run qa:editor`: 42 of 42).
- Pixel diff at 1280 and 390 px, v1.8.0 against v2.0.0, on Home, Extractions, Contact, Book Online, Dentist Near Dickson and Dr Patrick Huang: **identical** (12 of 12).
- `.gitignore` hides only generated files (`public/**/index.html`, `public/404.html`, `public/sitemap.xml`, `public/robots.txt`, `public/main.js`, `src/generated/`), local uploads (`/media/`), `.next` and `node_modules`. No dashboard route or source file is ignored.
- Scans: `qa:banned` clean (with the flagged client wording listed), `qa:secrets` clean (repo and the built client bundle), `qa:dashes` clean (no em or en dashes in any file). A build with dummy secret values put none of them in the client bundle.
- **npm audit** reports advisories in Next.js 15.4.11 (the version on every GYA dashboard build), sharp and undici. The fixes need Next 15.5 or later, outside the range Payload 3.90 is tested with. Not changed here; recommended as a separate GYA-wide update, tested on a preview first. The image optimiser named in the critical advisory is not used (`images.unoptimized`).
