# Lyneham Dental Care: SEO handover

For the GYA SEO team. Written 1 December 2026 for v1.8.0, before the switch from the old Drupal site. Live domain `https://lynehamdentalcare.com.au` (apex primary, www 308 to apex). The docs folder is not deployed.

## How the site is built

Static HTML on Vercel (repo `rowaynekapugama-GYA/lyneham-dental`, project `lyneham-dental`). No CMS and no build step: each page is `<path>/index.html`. There is no client dashboard yet, so every change is a code change through GYA.

**Where the SEO fields live** (all inside each page's `<head>`):

- `<title>` and `<meta property="og:title">`: keep them identical.
- `<meta name="description">` and `<meta property="og:description">`: keep them identical.
- `<link rel="canonical">` and `og:url`: absolute, apex, trailing slash, the page's own address.
- `og:image` is `/images/og-lyneham-dental-care.jpg` (1200 x 630) on every page, with `twitter:card` `summary_large_image`.
- JSON-LD blocks at the end of `<head>`: `Dentist` (homepage, contact and the six suburb pages, identical), `FAQPage` (service and suburb pages) and `BreadcrumbList` (every inner page).
- `sitemap.xml` is written by hand: add new pages, and update `<lastmod>` when a page's content changes. `robots.txt` blocks `/api/` only.
- Redirects are in `vercel.json`. Add new ones **above** the last rule (the trailing-slash rule must stay last). Write the source as `/old-address{/}?` so it matches with or without a trailing slash.

**Rules that keep the schema honest:** the FAQ schema must match the visible FAQ word for word (question and answer). If you edit an FAQ on the page, edit the JSON-LD too. The breadcrumb schema must match the visible breadcrumb. No review, rating or testimonial schema (AHPRA).

## Page table

All pages return 200, have exactly one H1, a self-referencing canonical on the apex, `lang="en-AU"`, the favicon, Apple touch icon and theme colour. Titles 46 to 61 characters, descriptions 136 to 166.

| Path | Title (length) | Description length | H1 | In sitemap | Indexable | Last change |
|---|---|---|---|---|---|---|
| `/` | Lyneham Dental Care &#124; Trusted Dentists in Lyneham, Canberra (59) | 158 | Everyday dentistry, done really well | yes | yes | 2026-11-24 |
| `/about-us/` | About Lyneham Dental Care &#124; Family-Owned Practice, Canberra (59) | 153 | A practice Canberra has trusted for over thirty years | yes | yes | 2026-12-01 |
| `/blog/` | Dental Health Blog &#124; Lyneham Dental Care, Canberra (50) | 141 | News and advice from our team | no | no (noindex, follow) |  |
| `/book-online/` | Book Online &#124; Lyneham Dental Care, Lyneham, Canberra (52) | 144 | Book your appointment | yes | yes | 2026-11-24 |
| `/contact/` | Contact Us &#124; Lyneham Dental Care, Lyneham, Canberra (51) | 150 | Contact us | yes | yes | 2026-11-24 |
| `/dentist-ainslie/` | Dentist Near Ainslie &#124; Lyneham Dental Care, Canberra (52) | 159 | Gentle dental care for Ainslie | yes | yes | 2026-11-24 |
| `/dentist-braddon/` | Dentist Near Braddon &#124; Lyneham Dental Care, Canberra (52) | 163 | Considered dental care near Braddon | yes | yes | 2026-11-24 |
| `/dentist-dickson/` | Dentist Near Dickson &#124; Lyneham Dental Care, Canberra (52) | 162 | Trusted dental care, close to Dickson | yes | yes | 2026-12-01 |
| `/dentist-downer/` | Dentist Near Downer &#124; Lyneham Dental Care, Canberra (51) | 141 | Trusted dental care, close to Downer | yes | yes | 2026-11-24 |
| `/dentist-oconnor/` | Dentist Near O’Connor &#124; Lyneham Dental Care, Canberra (53) | 149 | Trusted dental care for O’Connor | yes | yes | 2026-11-24 |
| `/dentist-watson/` | Dentist Near Watson &#124; Lyneham Dental Care, Canberra (51) | 164 | Trusted dental care near Watson | yes | yes | 2026-11-24 |
| `/fees-and-payment-options/` | Fees & Payment Options &#124; Lyneham Dental Care, Canberra (54) | 164 | Fees and payment options | yes | yes | 2026-11-24 |
| `/our-team/` | Our Team &#124; The Dentists of Lyneham Dental Care, Canberra (56) | 151 | The people behind your care | yes | yes | 2026-11-24 |
| `/patient-information/` | Patient Information &#124; Lyneham Dental Care, Canberra (51) | 158 | Information for our patients | yes | yes | 2026-11-24 |
| `/privacy-policy/` | Privacy Policy and Health Records &#124; Lyneham Dental Care (55) | 149 | Privacy policy | yes | yes | 2026-12-01 |
| `/services/` | Our Dental Services &#124; Lyneham Dental Care, Canberra (51) | 152 | Considered care for every smile | yes | yes | 2026-11-24 |
| `/our-team/dr-hung-ting-lin/` | Dr Hung-Ting Lin &#124; Dentist &#124; Lyneham Dental Care, Canberra (58) | 146 | Dr Hung-Ting Lin | yes | yes | 2026-11-24 |
| `/our-team/dr-kaitlyn-beers/` | Dr Kaitlyn Beers &#124; Dentist &#124; Lyneham Dental Care, Canberra (58) | 149 | Dr Kaitlyn Beers | yes | yes | 2026-11-24 |
| `/our-team/dr-patrick-huang/` | Dr Patrick Huang &#124; Principal Dentist &#124; Lyneham Dental Care (58) | 147 | Dr Patrick Huang | yes | yes | 2026-11-24 |
| `/our-team/dr-teresa-viengkhou/` | Dr Teresa Viengkhou &#124; Dentist &#124; Lyneham Dental Care, Canberra (61) | 155 | Dr Teresa Viengkhou | yes | yes | 2026-11-24 |
| `/services/cosmetic/` | Cosmetic Dentistry &#124; Lyneham Dental Care, Canberra (50) | 166 | Cosmetic dentistry | yes | yes | 2026-11-24 |
| `/services/general/` | General Dentistry &#124; Lyneham Dental Care, Canberra (49) | 157 | General dentistry | yes | yes | 2026-11-24 |
| `/services/preventative/` | Preventative Dentistry &#124; Lyneham Dental Care, Canberra (54) | 154 | Preventative care | yes | yes | 2026-11-24 |
| `/services/restorative/` | Restorative Dentistry &#124; Lyneham Dental Care, Canberra (53) | 139 | Restorative dentistry | yes | yes | 2026-11-24 |
| `/services/cosmetic/clear-aligners/` | Clear Aligners &#124; Lyneham Dental Care, Canberra (46) | 160 | Clear aligners | yes | yes | 2026-11-24 |
| `/services/cosmetic/teeth-whitening/` | Teeth Whitening &#124; Lyneham Dental Care, Canberra (47) | 142 | Teeth whitening | yes | yes | 2026-11-24 |
| `/services/cosmetic/veneers/` | Porcelain Veneers &#124; Lyneham Dental Care, Canberra (49) | 163 | Porcelain veneers | yes | yes | 2026-12-01 |
| `/services/general/dental-emergencies/` | Emergency Dentist &#124; Lyneham Dental Care, Canberra (49) | 149 | Emergency dental care | yes | yes | 2026-11-24 |
| `/services/general/extractions/` | Tooth Extractions &#124; Lyneham Dental Care, Canberra (49) | 143 | Tooth extractions | yes | yes | 2026-12-01 |
| `/services/general/fillings/` | Tooth-Coloured Fillings &#124; Lyneham Dental Care, Canberra (55) | 152 | Tooth-coloured fillings | yes | yes | 2026-11-24 |
| `/services/general/grinding-clenching-tmj/` | Teeth Grinding, Clenching & Jaw Pain &#124; Lyneham Dental Care (58) | 152 | Teeth grinding, clenching and jaw concerns | yes | yes | 2026-12-01 |
| `/services/general/snoring-mandibular-advancement-splint/` | Snoring Appliances (MAS) &#124; Lyneham Dental Care, Canberra (56) | 154 | Snoring and mandibular advancement splints | yes | yes | 2026-12-01 |
| `/services/preventative/check-up-and-clean/` | Dental Check-up & Clean &#124; Lyneham Dental Care, Canberra (55) | 154 | Examinations and professional cleaning | yes | yes | 2026-11-24 |
| `/services/preventative/childrens-dentistry/` | Children's Dentistry &#124; Lyneham Dental Care, Canberra (52) | 145 | Caring for younger smiles | yes | yes | 2026-11-24 |
| `/services/preventative/fissure-sealants/` | Fissure Sealants &#124; Lyneham Dental Care, Canberra (48) | 150 | Fissure sealants | yes | yes | 2026-11-24 |
| `/services/preventative/mouthguards/` | Custom Sports Mouthguards &#124; Lyneham Dental Care, Canberra (57) | 162 | Custom mouthguards | yes | yes | 2026-11-24 |
| `/services/restorative/cerec-one-visit-crowns/` | Single-Visit Crowns (CEREC) &#124; Lyneham Dental Care, Canberra (59) | 166 | Single-visit ceramic crowns | yes | yes | 2026-11-24 |
| `/services/restorative/crowns-and-bridges/` | Dental Crowns & Bridges &#124; Lyneham Dental Care, Canberra (55) | 147 | Crowns and bridges | yes | yes | 2026-11-24 |
| `/services/restorative/implant-restorations/` | Implant Restorations &#124; Lyneham Dental Care, Canberra (52) | 150 | Implant restorations | yes | yes | 2026-11-24 |
| `/services/restorative/inlays-and-onlays/` | Inlays & Onlays &#124; Lyneham Dental Care, Canberra (47) | 155 | Inlays and onlays | yes | yes | 2026-11-24 |
| `/services/restorative/root-canal-treatment/` | Root Canal Treatment &#124; Lyneham Dental Care, Canberra (52) | 136 | Root canal treatment | yes | yes | 2026-11-24 |

40 addresses in the sitemap; `/blog/` is the only page left out (see Blog).

## Redirect map (old Drupal addresses)

Counts: **5 same page** (one 308 only adds the trailing slash), **26 redirects that existed and now work in one hop**, **12 added this round**. Every row was tested with Vercel's own route compiler, with and without a trailing slash: one hop, landing on a 200 page.

Before v1.8.0 every redirect below except `/rss.xml` would have failed on Vercel: the `trailingSlash` setting runs before redirects, so `/service/extractions` went to `/service/extractions/` and then 404.

| Old address | New address | Status | Note | Source |
|---|---|---|---|---|
| `/` | `/` | 200 | Same page | Old homepage |
| `/about-us` | `/about-us/` | 308 | Same page | Old menu |
| `/services` | `/services/` | 308 | Same page | Old menu |
| `/patient-information` | `/patient-information/` | 308 | Same page | Old menu |
| `/contact` | `/contact/` | 308 | Same page | Old menu |
| `/service/preventative-care` | `/services/preventative/check-up-and-clean/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old services menu |
| `/service/childrens-dentistry` | `/services/preventative/childrens-dentistry/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old services menu |
| `/service/cosmetic-enhancements` | `/services/cosmetic/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old services menu |
| `/service/tooth-reconstruction-cerec-one-visit-dentistry` | `/services/restorative/cerec-one-visit-crowns/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old services menu |
| `/service/root-canal-treatment` | `/services/restorative/root-canal-treatment/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old services menu |
| `/service/grinding-and-temporomandibular-joint-dysfunction` | `/services/general/grinding-clenching-tmj/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old services menu |
| `/service/extractions` | `/services/general/extractions/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old services menu |
| `/service/emergency-dentist-our-canberra-patients` | `/services/general/dental-emergencies/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old services menu |
| `/node/64` | `/services/preventative/check-up-and-clean/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old homepage Read more links |
| `/node/68` | `/services/preventative/childrens-dentistry/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old homepage Read more links |
| `/node/65` | `/services/cosmetic/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old homepage Read more links |
| `/node/19` | `/services/restorative/cerec-one-visit-crowns/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old homepage Read more links |
| `/node/66` | `/services/restorative/root-canal-treatment/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old homepage Read more links |
| `/node/70` | `/services/general/grinding-clenching-tmj/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old homepage Read more links |
| `/node/67` | `/services/general/extractions/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old homepage Read more links |
| `/node/71` | `/services/general/dental-emergencies/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old homepage Read more links |
| `/node/(any other number)` | `/` | 301 | Redirect (fixed this round: one hop, either slash form) | Drupal node addresses |
| `/our-team-dr-patrick-huang` | `/our-team/dr-patrick-huang/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old team links |
| `/our-team-dr-hung-ting-lin` | `/our-team/dr-hung-ting-lin/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old team links |
| `/our-team-dr-kaitlyn-beers` | `/our-team/dr-kaitlyn-beers/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old team links |
| `/our-team-dr-teresa-viengkhou` | `/our-team/dr-teresa-viengkhou/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old team links |
| `/news` | `/blog/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old menu |
| `/rss.xml` | `/blog/` | 301 | Redirect (fixed this round: one hop, either slash form) | Drupal feed |
| `/portfolio` | `/services/` | 301 | Redirect (fixed this round: one hop, either slash form) | Client document |
| `/smile-gallery` | `/` | 301 | Redirect (fixed this round: one hop, either slash form) | Client document |
| `/news/history-lyneham-dental-care` | `/about-us/` | 301 | Redirect added this round | Old blog post (10 Feb 2014) |
| `/news/retired-team-members` | `/our-team/` | 301 | Redirect added this round | Old blog post (28 Apr 2023) |
| `/news/your-safety-our-first-priority` | `/about-us/` | 301 | Redirect added this round | Old blog post (17 Mar 2020) |
| `/news/important-information-lyneham-dental-care` | `/patient-information/` | 301 | Redirect added this round | Old blog post (2020, undated) |
| `/news/(any other post)` | `/blog/` | 301 | Redirect (fixed this round: one hop, either slash form) | Old blog |
| `/node` | `/` | 301 | Redirect added this round | Drupal |
| `/tags/dentist-lyneham-canberra` | `/` | 301 | Redirect added this round | Old blog tag page |
| `/taxonomy/term/(any)` | `/` | 301 | Redirect added this round | Drupal taxonomy pages |
| `/user, /user/(any)` | `/` | 301 | Redirect added this round | Drupal login |
| `/comment/(any)` | `/` | 301 | Redirect added this round | Drupal comments |
| `/search, /search/(any)` | `/` | 301 | Redirect added this round | Drupal search |
| `/sites/default/files/images/max.jpg` | `/` | 301 | Redirect added this round | Old blog image |
| `/sites/default/files/(any file)` | `/` | 301 | Redirect added this round | Old images and files |

Not reachable from GYA's workspace: the old `sitemap.xml` and `rss.xml` (blocked), so the list comes from the old site's menus, its News page, each post and Google's index. Old `?q=node/64` style addresses load the new homepage (200), so they don't 404. Watch Vercel logs and Search Console for 404s for two weeks after launch and add any that appear.

## Structured data

| Type | Pages | Notes |
|---|---|---|
| Dentist | 8 (homepage, contact, six suburb pages) | Name, address (45 Hall Street, Lyneham ACT 2602), phone +61 2 6249 1785, email admin@, hours Monday to Friday 08:30 to 17:30, URL, logo, image, `hasMap`, `areaServed` Canberra, `isAcceptingNewPatients`. Matches the footer and contact page. No `sameAs` (the site links to no social profiles) and no `priceRange`. |
| BreadcrumbList | 40 (every inner page) | Added in v1.8.0, built from the visible breadcrumb. |
| FAQPage | 23 (17 treatment pages, six suburb pages) | Word for word with the visible FAQs. v1.8.0 fixed the suburb pages, where the schema said "Veterans' Affairs (DVA)" and the page "Department of Veterans' Affairs (DVA)". |
| Person, Article, Review, AggregateRating | none | No Person schema for the dentists yet; no articles; review schema is not allowed. |

All 71 blocks parse as JSON, carry `@context` `https://schema.org`, and have the fields Google needs for each type.

## Blog

**New site:** `/blog/` has an introduction and no articles. It is `noindex, follow` and out of the sitemap until articles exist, so Google doesn't index an empty page. It stays in the header menu and footer (it was there already). When the first article goes up: remove the robots meta from `blog/index.html`, add `/blog/` and the article to `sitemap.xml`, and give the article Article schema, one H1, a date, an author (a named dentist only if they wrote it, otherwise "Lyneham Dental Care"), alt text, and links to the related service page and `/book-online/`.

**Old site posts** (all at `/news/...`, no author shown):

| Post | Date | Words | Value | Redirect now | Migrate later? |
|---|---|---|---|---|---|
| History of Lyneham Dental Care | 10 Feb 2014 | about 330 | Low to moderate: linked from every post's sidebar, the only post with lasting content | `/about-us/` | **Yes, worth a look**: rewrite as a practice history piece once Dr Huang confirms the facts (it is the former owner's first-person account) |
| Retired Team Members | 28 Apr 2023 | about 125 | Low: names retired dentists, photos of Drs Carolyn Smith and Stuart | `/our-team/` | Only if the practice wants it; needs consent for names and photos |
| Your safety is our first priority | 17 Mar 2020 | about 300 | None now: COVID-19 measures | `/about-us/` | No |
| Important Information from Lyneham Dental Care | 2020 (no date shown) | about 170 | None now: COVID-19 notice | `/patient-information/` | No |

Inbound links to these posts can't be measured from here; check Search Console's Links report after the Domain property is set up.

## AHPRA rules for new content

- No testimonials or reviews about clinical care, on the site or in schema.
- No "best", "expert", "specialist" (unless it is a registered specialist title), "leading", "#1", "pain-free", "painless", "guaranteed", "state of the art", "among the few". Plain usage such as "the best starting point is a consultation" is fine; claims about the practice are not. <!-- qa:allow: quotes the rules -->
- Every surgical or invasive page keeps the risks callout: "Risks and a second opinion. Any surgical or invasive procedure carries risks. Before proceeding, you should seek a second opinion from an appropriately qualified health practitioner." (Extractions, Implant Restorations, Root Canal, Crowns and Bridges, CEREC, Inlays and Onlays, Veneers.)
- Offers state the exact price, what is included and the offer period. No urgency ("limited time", "book now before..."). <!-- qa:allow: quotes the rules -->
- "Free" or "complimentary" for treatment only if the practice approves it. ("Complimentary parking" is a fact about parking and is fine.)
- Before and after photos only with patient consent, the same lighting and angle, no retouching, and a "results vary" line.
- Practitioner names, qualifications and roster only as the practice supplies them. Team order everywhere: Dr Patrick Huang, Dr Kaitlyn Beers, Dr Hung-Ting Lin, Dr Teresa Viengkhou.
- The practice is not accredited at present: don't use "accredited". It has cared for Canberra for over thirty years (founded 1993): not "20 years".
- Australian English, and no em or en dashes.

## After launch (SEO)

1. Search Console Domain property (TXT record), submit the sitemap, request indexing of the homepage and main service pages.
2. Bing Webmaster Tools: import from Search Console.
3. Google Business Profile: website `https://lynehamdentalcare.com.au/`, appointment link `/book-online/`. Hours, phone and address on the profile should match the site: Monday to Friday 8.30am to 5.30pm, 02 6249 1785, 45 Hall Street, Lyneham ACT 2602 (healthdirect's listing matches; the profile itself couldn't be checked from here).
4. GTM and GA4: done in v2.0.3, Tag Manager `GTM-WWWFKFSP` on the live domain and the Search Console verification tag on every page (README-CMS.md, "Search Console and Tag Manager"). Add GA4 inside Tag Manager; the `book_online` dataLayer event is ready for a GA4 conversion.
5. Two weeks of 404 watching (Vercel logs, Search Console), adding redirects as needed.
