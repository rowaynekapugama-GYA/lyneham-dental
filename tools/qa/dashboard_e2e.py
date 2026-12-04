"""
Browser drive of every dashboard function (GYA-CLIENT-DASHBOARD-SCOFIS.md, Verification), with Playwright.

    python3 tools/qa/dashboard_e2e.py <base url> <out dir> <test photo> <second test photo>

Needs a running build with a fresh database (ALLOW_FIRST_USER=true), a mock SMTP2GO and deploy hook
(SMTP2GO_ENDPOINT and PUBLISH_HOOK_URL pointing at it) and writes results.json plus screenshots to <out dir>.
Every test edit is put back at the end (Reset from files). Never run it against the live site.
"""
import json
import re
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

BASE, OUT, PHOTO, PHOTO2 = sys.argv[1].rstrip('/'), Path(sys.argv[2]), sys.argv[3], sys.argv[4]
MOCK_LOG = Path('/tmp/claude-0/qa/mock-log.jsonl')
OUT.mkdir(parents=True, exist_ok=True)
SHOTS = OUT / 'screens'
SHOTS.mkdir(exist_ok=True)
results = []
ADMIN = ('gya-admin@example.com', 'AdminPass2026x', 'Rowayne Kapugama')
EDITOR = ('reception@example.com', 'TempPass2026x', 'Reception Test')


def check(name, ok, detail=''):
    results.append({'check': name, 'ok': bool(ok), 'detail': detail})
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail else ''), flush=True)


def mock_entries():
    if not MOCK_LOG.exists():
        return []
    return [json.loads(x) for x in MOCK_LOG.read_text().splitlines() if x.strip()]


def canvas(pg):
    return pg.frame(name='ldc-canvas')


def wait_canvas(pg, timeout=40):
    t0 = time.time()
    while time.time() - t0 < timeout:
        f = canvas(pg)
        try:
            if f and f.evaluate('document.querySelectorAll("[data-edit]").length') > 0 and not pg.locator('.v-updating').count():
                return f
        except Exception:
            pass
        pg.wait_for_timeout(300)
    raise RuntimeError('canvas did not load')


def frame_box(pg):
    return pg.locator('iframe[name=ldc-canvas]').bounding_box()


def api(pg, method, path, body=None):
    return pg.evaluate(
        """async ([m, p, b]) => { const r = await fetch(p, { method: m, credentials: 'include', headers: b ? {'Content-Type': 'application/json'} : {}, body: b ? JSON.stringify(b) : undefined });
           let j = null; try { j = await r.json() } catch (e) {} return { status: r.status, json: j } }""",
        [method, path, body],
    )


COVERAGE_JS = r"""
() => {
  const out = { texts: [], images: [], total: 0, covered: 0, imgs: 0 };
  const skip = (el) => el.closest('header.site-header, script, style, noscript, svg, .sr-only, [hidden], template, iframe, select, option');
  const covered = (el) => el.closest('[data-edit], .ldc-chip, [data-edit-note], [data-edit-wrap]');
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || skip(el)) continue;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if ((!r.width && !r.height) || cs.display === 'none' || cs.visibility === 'hidden') continue;
    out.total++;
    if (covered(el)) out.covered++;
    else if (!el.closest('form label, form button, form .form-note, [role=status], .ldc-tip, .ldc-linkchip')) out.texts.push(t.slice(0, 80));
    else out.covered++;
  }
  document.querySelectorAll('main img, footer img').forEach((img) => {
    out.imgs++;
    if (!img.closest('[data-edit-img], [data-edit-note]') && !img.hasAttribute('data-edit-img')) out.images.push(img.getAttribute('src'));
  });
  return out;
}
"""


def sign_in(pg, email, password):
    pg.goto(BASE + '/admin/login')
    pg.fill('#email', email)
    pg.fill('#password', password)
    pg.click('button[type=submit]')


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 2200, 'height': 1200}, accept_downloads=True)
    pg = ctx.new_page()
    console_errors = []
    pg.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' and 'ERR_TUNNEL' not in m.text and 'fonts.g' not in m.text else None)

    # ------------------------------------------------------------------ first login, sign in, wrong password
    pg.goto(BASE + '/admin/login')
    check('first login screen while ALLOW_FIRST_USER is on and there are no users', pg.locator('h1').inner_text() == 'Create the first login')
    r = pg.request.get(BASE + '/cms/create-first-user')
    check("Payload's /cms/create-first-user stays 404", r.status == 404, str(r.status))
    pg.fill('#name', ADMIN[2]); pg.fill('#email', ADMIN[0]); pg.fill('#pw', ADMIN[1]); pg.fill('#pw2', ADMIN[1])
    pg.click('button[type=submit]')
    pg.wait_for_url(BASE + '/admin', timeout=30000)
    check('first login creates a GYA admin and signs in', 'Admin (GYA)' in pg.locator('.d-user').inner_text())
    r = api(pg, 'POST', '/api/dashboard/first-user', {'email': 'x@example.com', 'password': 'Another12345x'})
    check('a second "first login" is refused', r['status'] in (404, 409), str(r['status']))
    pg.click('text=Sign out')
    pg.wait_for_url(re.compile(r'/admin/login'))
    pg.screenshot(path=str(SHOTS / 'sign-in.png'))
    sign_in(pg, ADMIN[0], 'wrong-password-1')
    pg.wait_for_selector('.d-notice.danger')
    check('wrong password shows a plain message', 'not right' in pg.locator('.d-notice.danger').inner_text(), pg.locator('.d-notice.danger').inner_text())
    sign_in(pg, ADMIN[0], ADMIN[1])
    pg.wait_for_url(BASE + '/admin')
    check('sign in works', pg.locator('.d-welcome h1').count() == 1)
    console_errors.clear()  # the refused second first-login (409) and the wrong password (401) above are expected

    # ------------------------------------------------------------------ sidebar and home
    nav = [x.strip() for x in pg.locator('.d-nav a').all_inner_texts()]
    want = ['Dashboard', 'Pages', 'Blog Posts', 'Media Library', 'Team', 'Enquiries', 'SEO', 'Site Settings', 'Redirects', 'Users']
    check('sidebar order matches SCOFIS (no Before & After)', nav == want, ', '.join(nav))
    check('sidebar foot: View website, Signed in as, Sign out', all(x in pg.locator('.d-sidebar-foot').inner_text() for x in ['View website', 'Signed in as', 'Sign out']))
    check('top bar: practice name, View site, avatar and role', 'Lyneham Dental Care' in pg.locator('.d-topbar').inner_text() and 'View site' in pg.locator('.d-topbar').inner_text())
    pg.click('text=Import missing content')
    pg.wait_for_load_state('networkidle')
    pg.wait_for_timeout(1500)
    n_pages = api(pg, 'GET', '/api/pages?limit=0')['json']['totalDocs']
    check('Import missing content copies every page into the dashboard', n_pages == 42, f'{n_pages} pages')
    check('amber notice: changes not on the website yet', 'You have changes that are not on the website yet.' in pg.locator('.d-notice.warn').inner_text())
    check('notice about the publish hook is absent when PUBLISH_HOOK_URL is set', pg.locator('text=Publishing is not connected yet').count() == 0)
    check('quick actions: three cards', pg.locator('.d-quick a').count() == 3)
    ctx.set_default_timeout(30000)
    pg.set_viewport_size({'width': 1440, 'height': 900})
    pg.screenshot(path=str(SHOTS / 'home.png'))
    pg.set_viewport_size({'width': 2200, 'height': 1200})

    # ------------------------------------------------------------------ pages list
    pg.goto(BASE + '/admin/pages')
    groups = pg.locator('.d-card h2').all_inner_texts()
    check('Pages are grouped', groups[:5] == ['Main pages', 'Treatments and services', 'Team', 'Suburb pages', 'Legal and practice information'], ', '.join(groups))
    check('Header, menu and footer listed separately', pg.locator('text=Header, menu and footer').count() == 1)
    pg.fill('input[type=search]', 'extract')
    check('page search', pg.locator('.d-table tbody tr').count() == 1)

    # ------------------------------------------------------------------ coverage check on every page
    keys = [d['key'] for d in api(pg, 'GET', '/api/pages?limit=100&depth=0')['json']['docs']]
    coverage = {}
    for key in sorted(keys):
        pg.goto(f'{BASE}/admin/pages/{key}')
        f = wait_canvas(pg)
        cov = f.evaluate(COVERAGE_JS)
        coverage[key] = cov
    bad = {k: v for k, v in coverage.items() if v['texts'] or v['images']}
    check('coverage: every visible text and photo on all 42 pages is editable by clicking (or a Site Settings chip, the menu or the blog cards)', not bad,
          '; '.join(f"{k}: {v['texts'][:3]} {v['images'][:2]}" for k, v in list(bad.items())[:6]))
    (OUT / 'coverage.json').write_text(json.dumps(coverage, indent=1))

    # ------------------------------------------------------------------ page editor: the screen
    pg.goto(BASE + '/admin/pages/services--general--extractions')
    f = wait_canvas(pg)
    bar = pg.locator('.v-bar').inner_text()
    check('editor top bar: Pages, page name, Desktop | Mobile, saved state, Preview, View, Save changes',
          all(x in bar for x in ['Pages', 'Tooth Extractions', 'Desktop', 'Mobile', 'All changes saved', 'Preview', 'View', 'Save changes']), bar.replace('\n', ' | '))
    tabs = pg.locator('.v-tabs button').all_inner_texts()
    check('right panel tabs: Content | SEO | Sections | Settings', tabs == ['Content', 'SEO', 'Sections', 'Settings'], ', '.join(tabs))
    hint = pg.locator('.v-hint').inner_text().replace('\n', ' ')
    want_hint = 'Click any text on the page to edit it in place. Click any photo to replace it. Click a button or link, then Change link, to change where it goes. Press Save changes when you are done, then Publish website.'
    check('help card wording exactly as the spec', hint.strip() == want_hint, hint)
    check('PHOTOS ON THIS PAGE (N)', re.search(r'Photos on this page \(\d+\)', pg.locator('.v-panel-body').inner_text(), re.I) is not None)

    # ------------------------------------------------------------------ edit text, keeping the accent word
    h1 = f.locator('h1[data-edit]')
    h1.click()
    pg.keyboard.press('End')
    pg.keyboard.type(' today')
    pg.wait_for_timeout(300)
    check('typing marks the page "Unsaved changes"', 'Unsaved changes' in pg.locator('.v-state').inner_text())
    check('the selected wording shows in the panel', pg.locator('.v-selected').count() == 1)
    pg.screenshot(path=str(SHOTS / 'editor-word-selected.png'), clip={'x': 0, 'y': 0, 'width': 2200, 'height': 1200})

    # ------------------------------------------------------------------ unsaved changes warning
    msgs = []
    def on_dialog(d):
        msgs.append(d.message)
        d.dismiss()
    pg.on('dialog', on_dialog)
    pg.locator('.d-nav a', has_text='Blog Posts').click()
    pg.wait_for_timeout(500)
    check('leaving with unsaved edits asks first (sidebar)', msgs and msgs[-1] == 'You have unsaved changes. Leave without saving?', msgs[-1] if msgs else 'no dialog')
    pg.locator('.v-bar a', has_text='Pages').click()
    pg.wait_for_timeout(500)
    check('leaving with unsaved edits asks first (Pages button)', len(msgs) >= 2 and msgs[-1] == 'You have unsaved changes. Leave without saving?')
    check('still in the editor after Cancel', '/admin/pages/services--general--extractions' in pg.url)
    pg.remove_listener('dialog', on_dialog)

    pg.click('button:has-text("Save changes")')
    pg.wait_for_selector('.v-state:not(.dirty)')
    model = json.loads(api(pg, 'GET', '/api/pages?where[key][equals]=services--general--extractions&depth=0')['json']['docs'][0]['model'])
    s1 = next(s for s in model['sections'] if s['sectionId'] == 's1')
    h1v = s1['fields']['f9']['value']
    check('edit text saved, accent word kept', h1v.startswith('Tooth <em>extractions') and 'today' in h1v and h1v.count('<em>') == 1, h1v)

    # ------------------------------------------------------------------ change a link
    f = wait_canvas(pg)
    link = f.locator('[data-edit-href]').first
    href_id = link.get_attribute('data-edit-href')
    link.click()
    pg.wait_for_timeout(300)
    chip = f.locator('.ldc-linkchip button')
    check('a link shows the "Change link" chip', chip.is_visible())
    chip.click()
    pg.wait_for_selector('.d-modal')
    pg.locator('.d-modal input.d-input').first.fill('/contact/')
    pg.click('.d-modal button:has-text("Done")')
    pg.click('button:has-text("Save changes")')
    pg.wait_for_selector('.v-state:not(.dirty)')
    model = json.loads(api(pg, 'GET', '/api/pages?where[key][equals]=services--general--extractions&depth=0')['json']['docs'][0]['model'])
    sid, fk = href_id.split('|')
    got = next(s for s in model['sections'] if s['sectionId'] == sid)['fields'][fk]['href']
    check('change a link: saved', got == '/contact/', f'{href_id} -> {got}')

    # ------------------------------------------------------------------ replace the hero photo (under the overlay) and describe it
    pg.goto(BASE + '/admin/pages/home')
    f = wait_canvas(pg)
    box = frame_box(pg)
    hero = f.locator('[data-edit-img]').first
    hb = hero.bounding_box()
    # a point on the hero, right of the words: under the shade, not on text or a button
    pg.mouse.click(box['x'] + 1100, box['y'] + 330)
    pg.wait_for_selector('.d-modal', timeout=10000)
    check('a click on the hero (under its shade) opens Choose a photo', pg.locator('.d-modal h2').inner_text() == 'Choose a photo')
    pg.click('.d-modal button:has-text("Upload from your computer")')
    pg.set_input_files('.d-modal input[type=file]', PHOTO)
    pg.fill('.d-modal input.d-input', 'Test photo for the dashboard check')
    pg.click('.d-modal button:has-text("Upload and use this photo")')
    pg.wait_for_selector('.d-modal', state='detached', timeout=60000)
    pg.wait_for_timeout(500)
    new_src = f.locator('[data-edit-img]').first.get_attribute('src')
    check('the new photo shows on the page at once', '/images/' not in new_src, new_src)
    alt = pg.locator('.v-img-row input').first
    alt.fill('A family smiling together at the practice (test)')
    pg.click('button:has-text("Save changes")')
    pg.wait_for_selector('.v-state:not(.dirty)')
    model = json.loads(api(pg, 'GET', '/api/pages?where[key][equals]=home&depth=0')['json']['docs'][0]['model'])
    hv = next(iter(v for v in model['sections'][0]['fields'].values() if 'src' in v))
    check('replace a photo: saved with its Media Library id, new address and description', hv.get('media') is not None and hv['alt'] == 'A family smiling together at the practice (test)' and hv.get('srcset', '') == '', json.dumps(hv)[:200])
    # put back the original
    f = wait_canvas(pg)
    pg.mouse.click(box['x'] + 1100, box['y'] + 330)
    pg.wait_for_selector('.d-modal')
    check('"Put back the original photo" is offered', pg.locator('.d-modal button:has-text("Put back the original photo")').count() == 1)
    pg.click('.d-modal button:has-text("Put back the original photo")')
    pg.wait_for_timeout(300)
    check('original photo back on the page', '/images/' in f.locator('[data-edit-img]').first.get_attribute('src'))

    # ------------------------------------------------------------------ Desktop | Mobile, Sections tab
    pg.click('.v-device button:has-text("Mobile")')
    pg.wait_for_timeout(500)
    w = pg.locator('iframe[name=ldc-canvas]').evaluate('e => e.style.width')
    check('Mobile shows a 390 px page', w == '390px', w)
    pg.click('.v-tabs button:has-text("Sections")')
    pg.wait_for_timeout(300)
    rows = pg.locator('.d-section').count()
    check('Sections tab lists every section by name', rows >= 5 and pg.locator('.d-section .label').first.inner_text().strip() != '', f'{rows} sections')
    pg.set_viewport_size({'width': 1440, 'height': 900})
    pg.wait_for_timeout(600)
    pg.screenshot(path=str(SHOTS / 'editor-mobile-sections.png'))
    pg.set_viewport_size({'width': 2200, 'height': 1200})
    pg.click('.v-device button:has-text("Desktop")')
    w = pg.locator('iframe[name=ldc-canvas]').evaluate('e => e.style.width')
    check('Desktop shows a 1280 px page', w == '1280px', w)

    # hide a section, reorder, and a card: copy, remove
    sec_labels = pg.locator('.d-section .label').all_inner_texts()
    pg.locator('.d-section').nth(2).locator('.d-switch').click()
    check('the eye switch hides a section', 'Hidden from the page' in pg.locator('.d-section').nth(2).inner_text())
    pg.locator('.d-section').nth(3).locator('.d-section-head').click()
    pg.wait_for_timeout(300)
    lists = pg.locator('.d-section.open .d-list-item')
    before = lists.count()
    if before:
        lists.first.locator('button:has-text("Copy")').click()
        pg.wait_for_timeout(200)
        after = pg.locator('.d-section.open .d-list-item').count()
        pg.locator('.d-section.open .d-list-item').nth(1).locator('button[aria-label^="Remove"]').click() if False else None
        check('a card can be copied (added)', after == before + 1, f'{before} -> {after}')
        def accept(d):
            d.accept()
        pg.once('dialog', accept)
        pg.locator('.d-section.open .d-list-item').nth(1).locator('button[aria-label^="Remove"]').click()
        pg.wait_for_timeout(200)
        check('a card can be removed', pg.locator('.d-section.open .d-list-item').count() == before)
    # drag the 3rd section above the 2nd (keyboard drag)
    handle = pg.locator('.d-section').nth(2).locator('.d-handle')
    handle.focus()
    pg.keyboard.press('Space'); pg.wait_for_timeout(200); pg.keyboard.press('ArrowUp'); pg.wait_for_timeout(200); pg.keyboard.press('Space'); pg.wait_for_timeout(400)
    new_labels = pg.locator('.d-section .label').all_inner_texts()
    check('drag to reorder sections', new_labels != sec_labels, '')
    pg.click('button:has-text("Save changes")')
    pg.wait_for_selector('.v-state:not(.dirty)')
    f = wait_canvas(pg)
    hidden_ok = f.evaluate('document.querySelectorAll("[data-edit-section]").length')
    model = json.loads(api(pg, 'GET', '/api/pages?where[key][equals]=home&depth=0')['json']['docs'][0]['model'])
    check('Sections changes saved (hidden section, new order)', any(s.get('hidden') for s in model['sections']) and [s['sectionId'] for s in model['sections']][:3] != ['s1', 's2', 's3'], str([s['sectionId'] for s in model['sections']]))

    # ------------------------------------------------------------------ SEO tab
    pg.click('.v-tabs button:has-text("SEO")')
    title_in = pg.locator('.v-panel-body input.d-input').first
    title_in.fill('Dentist Lyneham, Canberra | Lyneham Dental Care test')
    seo_txt = pg.locator('.v-panel-body').inner_text()
    check('SEO tab: counts, verdict and Google preview', 'How it may look in Google' in seo_txt and re.search(r'(Good|Short|Too long|Missing)', seo_txt) is not None)
    check('SEO tab: canonical is shown to GYA', 'Canonical address (GYA only)' in seo_txt)
    pg.click('button:has-text("Save changes")')
    pg.wait_for_selector('.v-state:not(.dirty)')

    # ------------------------------------------------------------------ Settings tab: history, restore
    pg.click('.v-tabs button:has-text("Settings")')
    hist = pg.locator('button:has-text("Put this version back")').count()
    check('Settings tab: earlier versions kept', hist >= 2, f'{hist} versions')
    pg.once('dialog', lambda d: d.accept())
    pg.locator('button:has-text("Put this version back")').last.click()
    pg.wait_for_timeout(400)
    pg.click('button:has-text("Save changes")')
    pg.wait_for_selector('.v-state:not(.dirty)')
    model = json.loads(api(pg, 'GET', '/api/pages?where[key][equals]=home&depth=0')['json']['docs'][0]['model'])
    check('restore an earlier version of a page', not any(s.get('hidden') for s in model['sections']) and [s['sectionId'] for s in model['sections']][:3] == ['s1', 's2', 's3'])

    # ------------------------------------------------------------------ Preview, View, chips, menu note
    f = wait_canvas(pg)
    chip_el = f.locator('main .ldc-chip:visible').first
    chip_el.click()
    pg.wait_for_timeout(300)
    check('a practice detail is a shaded chip that says it is changed in Site Settings', 'Site Settings' in pg.locator('.d-toasts').inner_text())
    f.locator('header.site-header').click(position={'x': 600, 'y': 40})
    pg.wait_for_timeout(300)
    check('clicking the menu says where it is changed', 'menu is part of the design' in pg.locator('.d-toasts').inner_text())
    with ctx.expect_page() as newp:
        pg.click('.v-bar button:has-text("Preview")')
    prev = newp.value
    prev.wait_for_load_state()
    check('Preview opens the page as it will look', prev.locator('h1').count() == 1 and prev.locator('[data-edit]').count() == 0 and 'admin/preview' in prev.url)
    gtm = prev.evaluate("!!document.querySelector('script[src*=googletagmanager]')")
    check('Tag Manager never loads in the preview', not gtm)
    prev.close()
    view = pg.locator('.v-bar a:has-text("View")').get_attribute('href')
    check('View opens the live page', view.endswith('/'), view)

    # ------------------------------------------------------------------ footer words, from any page
    pg.goto(BASE + '/admin/pages/contact')
    f = wait_canvas(pg)
    fe = f.locator('footer [data-edit]').first
    fe.click()
    pg.keyboard.press('End')
    pg.keyboard.type(' (test)')
    pg.click('button:has-text("Save changes")')
    pg.wait_for_selector('.v-state:not(.dirty)')
    g = api(pg, 'GET', '/api/globals/site-settings?depth=0')['json']
    check("footer words edited from a page are saved for every page", '(test)' in (g.get('footer') or ''))
    pg.goto(BASE + '/admin/pages/site')
    f = wait_canvas(pg)
    check('Header, menu and footer editor shows the footer change, sections not editable', '(test)' in f.locator('footer').inner_text() and f.locator('main [data-edit]').count() == 0)

    # ------------------------------------------------------------------ Site Settings flowing everywhere
    pg.goto(BASE + '/admin/settings')
    phone = pg.locator('label:has-text("Phone") + input')
    phone.fill('02 6249 9999')
    pg.click('button:has-text("Save settings")')
    pg.wait_for_timeout(1500)
    pg.goto(BASE + '/admin/pages/contact')
    f = wait_canvas(pg)
    body = f.evaluate('document.documentElement.outerHTML')
    check('Site Settings flow everywhere (chips, tel links, schema)', '02 6249 9999' in body and 'tel:0262499999' in body and '+61 2 6249 9999' in body and '02 6249 1785' not in body)
    pg.goto(BASE + '/admin/settings')
    pg.screenshot(path=str(SHOTS / 'site-settings.png'))
    check('GYA-only settings shown to GYA', pg.locator('text=GYA only').count() >= 1)

    # ------------------------------------------------------------------ media upload and replace
    pg.goto(BASE + '/admin/media')
    pg.set_input_files('input[type=file]', PHOTO2)
    pg.click('button:has-text("Upload photos")')
    pg.wait_for_timeout(3000)
    n_media = api(pg, 'GET', '/api/media?limit=0')['json']['totalDocs']
    check('media upload', n_media >= 2, f'{n_media} photos')
    m = api(pg, 'GET', '/api/media?limit=1&sort=-createdAt')['json']['docs'][0]
    check('uploads are saved as WebP, at most 2400 px', m['mimeType'] == 'image/webp' and max(m['width'], m['height']) <= 2400, f"{m['mimeType']} {m['width']}x{m['height']}")
    pg.locator('.d-media-item').first.click()
    pg.wait_for_timeout(500)
    rep = pg.locator('.d-modal input[type=file]')
    if rep.count():
        old_url = m['url']
        rep.set_input_files(PHOTO)
        pg.wait_for_timeout(3000)
        m2 = api(pg, 'GET', f"/api/media/{m['id']}")['json']
        check('Replace everywhere swaps the file behind the same library photo', m2['url'] != old_url or m2.get('filesize') != m.get('filesize'), f"{old_url} -> {m2['url']}")
    else:
        check('Replace everywhere swaps the file behind the same library photo', False, 'no replace control')

    # ------------------------------------------------------------------ blog post create, publish, unpublish, delete
    pg.goto(BASE + '/admin/posts/new')
    check('AHPRA reminder at the top of the blog editor', 'AHPRA' in pg.locator('.d-notice.info').first.inner_text())
    pg.fill('label:has-text("Title") + input', 'Looking after your teeth over the holidays (test)')
    pg.locator('.ProseMirror').click()
    pg.keyboard.type('A short test article. ')
    pg.locator('.d-rte-toolbar button[title="Bold"]').click(); pg.keyboard.type('Bold words.'); pg.locator('.d-rte-toolbar button[title="Bold"]').click()
    pg.fill('label:has-text("Summary") + textarea', 'A test summary for the dashboard check.')
    pg.fill('label:has-text("Category") + input', 'Test')
    pg.click('button:has-text("Publish article")')
    pg.wait_for_url(re.compile(r'/admin/posts/\d+'), timeout=30000)
    post_id = pg.url.rstrip('/').split('/')[-1]
    post = api(pg, 'GET', f'/api/posts/{post_id}')['json']
    check('blog post created and published', post['status'] == 'published' and '<strong>' in post['body'], post['slug'])
    with ctx.expect_page() as newp:
        pg.click('button:has-text("Preview")')
    pp = newp.value
    pp.wait_for_load_state()
    check('post preview renders with the site design', 'Looking after your teeth' in pp.locator('h1').inner_text())
    pp.close()
    pg.goto(BASE + '/admin/posts')
    check('Blog Posts list: All, Published, Drafts and search', pg.locator('.d-tabs button').count() == 3 and pg.locator('input[type=search]').count() == 1)
    pg.locator('tr', has_text='Looking after your teeth').locator('button:has-text("Unpublish")').click()
    pg.wait_for_timeout(1500)
    check('unpublish', api(pg, 'GET', f'/api/posts/{post_id}')['json']['status'] == 'draft')
    pg.locator('tr', has_text='Looking after your teeth').locator('button:has-text("Publish")').click()
    pg.wait_for_timeout(1500)
    check('publish again from the list', api(pg, 'GET', f'/api/posts/{post_id}')['json']['status'] == 'published')
    # (deleted after the build check below)

    # ------------------------------------------------------------------ enquiry logged and emailed
    n0 = len(mock_entries())
    r = pg.request.post(BASE + '/api/enquiry', data=json.dumps({'name': 'Test Patient', 'phone': '0400 000 000', 'email': 'patient@example.com', 'contact_method': 'phone', 'message': 'Test enquiry, please ignore.', 'consent': True, 'page': '/contact/'}), headers={'Content-Type': 'application/json'})
    sent = mock_entries()[n0:]
    emailed = [json.loads(e['body']) for e in sent if 'email' in e['path']]
    check('an enquiry is emailed through SMTP2GO', r.status == 200 and emailed and 'rowayne@gyaclients.com' in emailed[-1]['to'], f'status {r.status}, to {emailed[-1]["to"] if emailed else None}')
    check('the email keeps the Reply-To header', emailed and emailed[-1]['custom_headers'][0] == {'header': 'Reply-To', 'value': 'patient@example.com'})
    pg.goto(BASE + '/admin/enquiries')
    check('an enquiry is logged with its form name', 'Test Patient' in pg.content() and 'Contact form' in pg.content())
    r = pg.request.post(BASE + '/api/enquiry', data=json.dumps({'name': 'x', 'phone': '1', 'email': 'bad'}), headers={'Content-Type': 'application/json'})
    check('a bad submission gets the same 400 as v1.8.0', r.status == 400)
    r = pg.request.post(BASE + '/api/enquiry', data=json.dumps({'website': 'spam', 'name': 'Bot'}), headers={'Content-Type': 'application/json'})
    check('the honeypot quietly ignores bots', r.status == 200)
    pg.click('text=Test Patient')
    pg.check('input[type=checkbox]')
    pg.fill('textarea', 'Called back (test).')
    pg.click('button:has-text("Save")')
    pg.wait_for_timeout(1000)
    pg.goto(BASE + '/admin/enquiries?f=open')
    check('Not followed up list', 'Test Patient' not in pg.locator('.d-card').inner_text())
    with pg.expect_download() as dl:
        pg.goto(BASE + '/admin/enquiries')
        pg.click('text=Download for Excel (CSV)')
    csvp = dl.value.path()
    check('Download for Excel (CSV)', 'Test Patient' in Path(csvp).read_text(encoding='utf-8-sig'))
    pg.screenshot(path=str(SHOTS / 'enquiries.png'))

    # ------------------------------------------------------------------ SEO screen
    pg.goto(BASE + '/admin/seo')
    check('SEO screen: every page and post with verdicts', pg.locator('.d-table tbody tr').count() >= 43)
    pg.click('button:has-text("Worth a look")')
    worth = pg.locator('.d-table tbody tr').count()
    pg.locator('.d-table tbody tr').first.locator('button:has-text("Edit")').click()
    check('SEO Edit pop-up', pg.locator('.d-modal').count() == 1, f'{worth} worth a look')
    pg.click('.d-modal button:has-text("Cancel")')

    # ------------------------------------------------------------------ Publish website
    n0 = len(mock_entries())
    pg.goto(BASE + '/admin')
    pg.click('button:has-text("Publish website")')
    pg.wait_for_timeout(1500)
    hooks = [e for e in mock_entries()[n0:] if e['path'] == '/hook']
    check('Publish website fires the deploy hook', len(hooks) == 1)
    pg.reload(); pg.wait_for_timeout(800)
    check('after publishing: up to date, with when and by whom', 'up to date' in pg.locator('.d-notice').first.inner_text() and ADMIN[2] in pg.locator('.d-notice').first.inner_text())

    # ------------------------------------------------------------------ users, the editor role
    pg.goto(BASE + '/admin/users')
    pg.fill('label:has-text("Name") + input', EDITOR[2])
    pg.fill('label:has-text("Email") + input', EDITOR[0])
    pg.fill('label:has-text("Temporary password") + input', EDITOR[1])
    pg.click('button:has-text("Add user")')
    pg.wait_for_timeout(1500)
    check('add a user with a temporary password', EDITOR[0] in pg.content())
    pg.goto(BASE + '/admin/redirects')
    pg.fill('label:has-text("From") + input', '/old-test-page')
    pg.fill('label:has-text("To") + input', '/contact/')
    pg.click('button:has-text("Add redirect")')
    pg.wait_for_timeout(1000)
    check('Redirects: add (GYA only)', '/old-test-page' in pg.content())

    ed = browser.new_context(viewport={'width': 1440, 'height': 900})
    ep = ed.new_page()
    ep.goto(BASE + '/admin/login')
    ep.fill('#email', EDITOR[0]); ep.fill('#password', EDITOR[1]); ep.click('button[type=submit]')
    ep.wait_for_url(re.compile(r'/admin/change-password'))
    check('a temporary password must be changed at the next sign in', 'Choose your password' in ep.locator('h1').inner_text())
    ep.fill('#cur', EDITOR[1]); ep.fill('#pw', 'ReceptionOwn2026'); ep.fill('#pw2', 'ReceptionOwn2026'); ep.click('button[type=submit]')
    ep.wait_for_url(BASE + '/admin')
    enav = [x.strip() for x in ep.locator('.d-nav a').all_inner_texts()]
    check("editor: no Redirects or Users in the sidebar", 'Redirects' not in enav and 'Users' not in enav, ', '.join(enav))
    check('editor: no import tools', ep.locator('text=Import missing content').count() == 0)
    for path in ['/admin/users', '/admin/redirects']:
        ep.goto(BASE + path)
        check(f'editor: {path} refused', 'That page is not here' in ep.content())
    r = ep.request.get(BASE + '/cms')
    ep.goto(BASE + '/cms')
    ep.wait_for_timeout(1500)
    check('editor: /cms refused', 'Unauthorized' in ep.content() or 'not allowed' in ep.content().lower() or '/cms/login' in ep.url or 'unauthorized' in ep.url)
    rr = api(ep, 'POST', '/api/dashboard/import?mode=reset')
    check('editor: import API refused', rr['status'] == 403, str(rr['status']))
    ep.goto(BASE + '/admin/settings')
    check('editor: GYA-only settings hidden', ep.locator('text=GYA only').count() == 0 and ep.locator('text=Tag Manager').count() == 0)
    gtm_before = json.loads(api(pg, 'GET', '/api/globals/site-settings?depth=0')['json']['model'])['tracking']['gtmId']
    rr = api(ep, 'PATCH', '/api/dashboard/settings', {'settings': {'tracking': {'gtmId': 'GTM-EVIL1'}, 'hideFromGoogle': True}})
    g = json.loads(api(pg, 'GET', '/api/globals/site-settings?depth=0')['json']['model'])
    check('editor: GYA-only settings cannot be changed through the API', g['tracking']['gtmId'] == gtm_before != 'GTM-EVIL1' and g['hideFromGoogle'] is False)
    ep.goto(BASE + '/admin/pages/home')
    wait_canvas(ep)
    ep.click('.v-tabs button:has-text("SEO")')
    check('editor: canonical is GYA only', ep.locator('text=Canonical address').count() == 0)
    ed.close()

    # ------------------------------------------------------------------ build with this database (done by the caller), then delete and reset
    (OUT / 'state.json').write_text(json.dumps({'post_id': post_id, 'post_slug': post['slug']}))
    results.append({'check': 'console errors on dashboard pages (fonts blocked in the test sandbox ignored)', 'ok': not console_errors, 'detail': '; '.join(console_errors[:5])})
    browser.close()

(OUT / 'results.json').write_text(json.dumps(results, indent=1))
print(f"\n{sum(r['ok'] for r in results)} of {len(results)} checks passed")
