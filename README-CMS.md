# Lyneham Dental Care: the client dashboard (v2.0.0)

The practice edits its own website at **/admin**, in the GYA standard dashboard (the SCOFIS look: sidebar, visual page editor, Publish website). GYA's own Payload admin is at **/cms** and is for GYA only. The public site is still the approved static HTML, served byte for byte as v1.8.0: nothing on it reads the database while a visitor is on it.

## How it works

1. The practice signs in at `/admin`, clicks wording or a photo on the real page, and presses **Save changes**. That is stored in the dashboard's database (Neon Postgres). New photos go to Vercel Blob.
2. **Publish website** fires the Vercel deploy hook (`PUBLISH_HOOK_URL`).
3. The build (`npm run build`, `scripts/build.mjs`) runs the database migrations, pulls the dashboard's content into `content/`, renders every page into `public/` from the approved HTML templates (`src/render`), then runs `next build`.

With no `DATABASE_URL`, an empty database, or a database that has not been imported yet, the build uses the JSON committed in `content/`, which renders the v1.8.0 pages exactly (`npm run qa:parity`). So the live site cannot break because of the dashboard, and `/admin` simply says "The dashboard isn't set up yet".

What lives where:

| | |
|---|---|
| `content/` | The site as data: each page's sections and wording (`pages/`), the approved HTML of each section with placeholders (`templates/`), the shared head, header and footer (`chrome.json`), practice details (`site-settings.json`). Written by the build's pull; templates never change in the dashboard. |
| `src/render/` | Turns `content/` back into the pages, the sitemap, `robots.txt` and `main.js`. |
| `src/middleware.ts` | The addresses: the 41 old Drupal redirects (`data/legacy-redirects.json`, one 301 each), the dashboard's redirects, the trailing slash (one 308), the pages, and the site's 404 page with a real 404 status. |
| `next.config.mjs` | The v1.8.0 headers (HSTS, the public Content-Security-Policy, `noindex` on `*.vercel.app`), a separate CSP and `noindex` for `/admin`, `/cms` and `/api`. |
| `src/app/(dashboard)`, `src/dashboard` | The dashboard. `public/admin-assets/page-edit.js` is the in-page half of the visual editor (only ever loaded inside the editor). |
| `src/app/(payload)`, `src/cms`, `migrations/` | Payload 3 (data layer, `/cms`, `/api/...`), its collections and the database migrations. |
| `src/app/api/enquiry` | The contact form relay: same address (`/api/enquiry`) and variables as v1.8.0, now also saved to Enquiries. |
| `tools/` | The one-off conversion from the v1.8.0 files (`tools/extract-static-site`) and the QA scripts used for the audit (`tools/qa`). Not deployed. |

## Vercel build settings

All set in `vercel.json`, so Vercel needs no extra setup:

| Setting | Value |
|---|---|
| Framework Preset | `nextjs` (`"framework": "nextjs"`) |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | Next.js default (`.next`): leave it unset |
| Region | `syd1` (functions in Sydney, next to the Neon and Blob stores) |
| Node.js | 20 or 22 (`engines` is `>=20.9.0`) |

What in Vercel's own settings would override or break this (Project Settings, Build and Deployment):

- **Output Directory**: if its Override switch is on (v1.8.0 used the "Other" preset, which may have left it set to the repo root or `public`), Vercel looks in the wrong place and the deployment fails or serves only files. Switch the override off.
- **Root Directory**: must be empty (the repo root).
- **Framework Preset, Build Command, Install Command**: `vercel.json` wins over these, and the screen shows them as overridden. If someone removes them from `vercel.json`, a leftover "Other" preset with an empty build command would deploy the raw files without the dashboard or the redirects.
- **Ignored Build Step**: must be empty, or Publish website may build nothing.
- **Node.js Version**: 20.x or 22.x.

## Environment variables

Set in Vercel, Project Settings, Environment Variables, for **Production and Preview**. Never commit real values (`.env.example` lists them empty).

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Neon Postgres connection string (created by the Neon store) |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token (created by the Blob store) |
| `PAYLOAD_SECRET` | Random string of at least 32 characters |
| `PUBLISH_HOOK_URL` | The Vercel deploy hook fired by Publish website |
| `NEXT_PUBLIC_SERVER_URL` | The address the dashboard is used on, no trailing slash: staging now, the domain at go-live |
| `ALLOW_FIRST_USER` | `true` only while the first login is made, then deleted |

Plus the site's existing SMTP2GO variables, unchanged:

| Variable | What it is |
|---|---|
| `SMTP2GO_API_KEY` | The practice's own SMTP2GO API key (contact form) |
| `SENDER_EMAIL` | `Lyneham Dental Care <website@lynehamdentalcare.com.au>`, on a domain verified in SMTP2GO |
| `ENQUIRY_TO` | Who the enquiry emails go to (To), comma separated. From 2.0.2 this should be `admin@lynehamdentalcare.com.au` only. If empty, To is admin@lynehamdentalcare.com.au. |
| `ENQUIRY_CC` | Who gets a copy (CC), comma separated, new in 2.0.2. Optional: if empty, CC is rowayne@gyaclients.com. |

Who gets each enquiry email (since v2.0.2, `src/lib/recipients.ts`). To and CC are each taken from the first of these that has at least one valid address:

1. Site Settings (GYA only): **Enquiry recipients** for To, **Enquiry copies (CC)** for CC;
2. the variables `ENQUIRY_TO` and `ENQUIRY_CC`;
3. the built-in defaults: To `admin@lynehamdentalcare.com.au`, CC `rowayne@gyaclients.com`.

Invalid addresses are skipped (the log says how many, never which), duplicates are dropped, and anyone already in To is taken out of CC, so nobody gets two copies. With the old `ENQUIRY_TO` (admin@ and rowayne@) both stay on To and the CC is empty; change `ENQUIRY_TO` to admin@ only to move rowayne@ to CC. If SMTP2GO answers but reports that nothing was sent, the form shows its error and the enquiry is saved in the dashboard as "failed"; if only some addresses failed, the email counts as sent and the log notes how many failed.

Notes:
- The Neon store is created from Vercel (Storage, Create, Neon, region **Sydney, ap-southeast-2**) and connected to the project; it adds `DATABASE_URL` (and `POSTGRES_URL`, also accepted).
- The Blob store: Storage, Create, Blob, **public**, region **Sydney (syd1)**, connected to the project; it adds `BLOB_READ_WRITE_TOKEN`.
- `PAYLOAD_SECRET`: generate one with `openssl rand -base64 48`. Changing it later signs everyone out.
- `PUBLISH_HOOK_URL`: Project Settings, Git, Deploy Hooks: name `Publish website`, branch `main` (production). Copy the URL into the variable. For the staging rollout below, a second hook on the `cms` branch can be used for Preview.
- No tracking IDs are variables any more: the Tag Manager container ID is in Site Settings (GYA only). Empty loads nothing. GA4 and the Meta Pixel are added inside Tag Manager.

## Search Console and Tag Manager (since v2.0.3)

- **Search Console verification tag:** in the head of every public page, in the server HTML, on every address. The value is in `src/render/tracking.ts` (`SEARCH_CONSOLE_VERIFICATION`). Keep it while Search Console uses the HTML tag method; remove it only if the property is later verified another way (for example a DNS TXT record).
- **Google Tag Manager:** the container is **GTM-WWWFKFSP**. To change it (or empty it to switch tracking off): dashboard, **Site Settings**, Tracking, **Google Tag Manager container ID** (GYA only), Save settings, then **Publish website**. The ID must look like `GTM-ABC1234`. The snippet itself (Google's current Google tag install for a container) is in `src/render/tracking.ts`; there is no `gtag('config', ...)` line, as GA4 and the Meta Pixel are added inside Tag Manager.
- **Where it loads:** once per page, at the top of the head, on `lynehamdentalcare.com.au` and `www` only. The build writes every page twice (`public/<page>` and `public/_live/<page>`, the second with Tag Manager); `src/middleware.ts` serves the `_live` copy when the host is the live domain and `VERCEL_ENV` is not `preview`. So `*.vercel.app`, preview deployments, `localhost`, `/admin`, `/cms` and the page editor's preview never load it. Changing the live addresses: `LIVE_HOSTS` in `src/render/tracking.ts`.
- The `book_online` click event already goes into `window.dataLayer`, so a Tag Manager trigger on that custom event picks up booking clicks.

## Rollout

1. The commit is on the `cms` branch, then `main` is fast-forwarded to it. Before the variables exist, both deploy as the v1.8.0 site with `/admin` showing "The dashboard isn't set up yet".
2. Create the Neon and Blob stores, add the variables (above), add the deploy hook, and redeploy (Deployments, the newest, Redeploy).
3. First login and Import (below), on the staging address.
4. Run the dashboard checks on staging (`docs/GO-LIVE.md`, section "Dashboard"), then revert the test edits (Reset from files).
5. At go-live: switch `NEXT_PUBLIC_SERVER_URL` (below).

## First login and Import

1. In Vercel add `ALLOW_FIRST_USER` = `true` (Production and Preview) and redeploy.
2. Open `https://lyneham-dental.vercel.app/admin/login`. It says **Create the first login**. Enter GYA's name, email and a password (10 or more characters with letters and numbers). This account is always a GYA admin.
3. Straight away: delete `ALLOW_FIRST_USER` in Vercel and redeploy. (Payload's own `/cms/create-first-user` is always closed.)
4. On the dashboard home, click **Import missing content**. It copies the 42 pages, the footer and Site Settings from `content/` into the database. It never overwrites anything already there.
5. Users, Add a user: the practice's login(s) as **Editor**, with a temporary password. They choose their own at the first sign in.
6. Click **Publish website** once. The build now pulls from the database; the site is unchanged.

**Reset from files** (GYA only, dashboard home) makes the database match the repo's `content/` exactly: every page, the footer, Site Settings, posts and redirects. Each page's dashboard version is kept in its history first, so it can be put back.

## Going live: `NEXT_PUBLIC_SERVER_URL`

When the domain points at Vercel:

1. Change `NEXT_PUBLIC_SERVER_URL` (Production) from `https://lyneham-dental.vercel.app` to `https://lynehamdentalcare.com.au` (no trailing slash). Leave Preview on the staging address.
2. Redeploy production.
3. Sign in at `https://lynehamdentalcare.com.au/admin`. Sessions from the staging address do not carry over, so everyone signs in again once.

Sign-ins are accepted from the live domain (and www), the staging address and the current deployment's own addresses (`src/cms/origins.ts`). Add more with `EXTRA_ORIGINS` (comma separated) if ever needed.

## Restore an earlier version of a page

Every save keeps the page's previous version (the last 20 saves). In the page editor: **Settings** tab, **Earlier versions of this page**, then **Put this version back** on the one you want. It loads into the editor (nothing is saved yet); check it, press **Save changes**, then **Publish website**.

For anything older, GYA can use **Reset from files** (the approved copy in the repo), or restore the Neon database to a point in time (Neon keeps a history: Vercel, Storage, the Neon store, Restore).

## The privacy policy is now edited on the website

Once the dashboard is live, **the website is the source of truth for the privacy policy**, not the Claude Doc (`GpHk9HWumxr1aXS6b56QBv`). The practice edits it like any page: Pages, Legal and practice information, Privacy Policy and Health Records. The "Last updated" line is ordinary wording on the page: change it by hand when the policy changes. It is not filled in automatically. The Claude Doc is a record of the wording at launch and should not be edited any more.

## The blog

The first published post switches the blog on by itself: its card appears on `/blog/`, its page at `/blog/<address>/` (with Article schema and breadcrumbs), both addresses go into the sitemap, and the `noindex` comes off `/blog/`. When the last post is unpublished or deleted, `/blog/` goes back to the approved "Articles are on the way" box, `noindex, follow`, and out of the sitemap. The old "History of Lyneham Dental Care" post is not migrated (its address still redirects to About Us).

## The old deploy script

The old `deploy-lyneham.sh` that copied a zip over the repo **must no longer be used**: it would write the v1.x files over the dashboard build. Changes now go in through Git only (this release was pushed to the `cms` branch and then `main`), and the practice's own changes go in through the dashboard and Publish website.

## Checks to run after a change in code

    npm ci
    npm run typecheck
    npm run render && npm run qa:parity -- <folder with the approved v1.8.0 site>   # 42 of 42 identical
    npm run qa:editor                                                               # editor minus marks = public page
    npm run qa:banned && npm run qa:secrets && npm run qa:dashes
    npm run build

The browser drive of every dashboard function is `tools/qa/dashboard_e2e.py` (needs a test database and the mock SMTP2GO; never run it against the live site).
