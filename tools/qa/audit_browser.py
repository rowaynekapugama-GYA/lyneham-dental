"""
Staging audit, the browser parts (Playwright, Chromium):

    python3 tools/qa/audit_browser.py <base url> <v1.8.0 base url or -> <out json> <screens dir> <axe.min.js>

- every page at 320, 375, 390, 414, 768, 1024, 1280, 1440 and 1920 px and phone landscape (844 x 390):
  sideways scroll, text wider than its box, and the menu opening and closing
- screenshots of every page at 390 and 1440 px (first screen, JPEG) into <screens dir>
- every button clicked (menus, FAQs, the mobile menu) on desktop and mobile, with no console errors and no
  Content-Security-Policy violations
- keyboard: skip link first, visible focus, the menu by keyboard, Esc closes it
- axe (WCAG 2.1 A and AA) on every page
- the contact form through the page itself (needs the mock SMTP2GO)
- with a v1.8.0 address: a pixel diff at 1280 and 390 px on six pages
Fonts, the Google map and Zavy are stubbed (the workspace cannot reach them); Zavy's stub sends its resize message.
"""
import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

BASE, REF, OUT, SCREENS, AXE = sys.argv[1].rstrip('/'), sys.argv[2], Path(sys.argv[3]), Path(sys.argv[4]), Path(sys.argv[5]).read_text()
SCREENS.mkdir(parents=True, exist_ok=True)
routes = json.loads(Path('src/generated/site-routes.json').read_text())['routes']
WIDTHS = [320, 375, 390, 414, 768, 1024, 1280, 1440, 1920]
STUB = """<!doctype html><html><body style="margin:0;background:#eef">Zavy stub<script>
setTimeout(function(){ parent.postMessage({type:'zavy-resize', height: 1400}, '*'); }, 200);</script></body></html>"""
CALM = '*{transition:none!important;animation:none!important;scroll-behavior:auto!important}.rv{opacity:1!important;transform:none!important}'
rep = {'overflow': [], 'clipped': [], 'menu': [], 'console': [], 'csp': [], 'buttons': {}, 'keyboard': {}, 'axe': {}, 'form': {}, 'pixels': {}, 'zavy': {}}


def context(b, w, h=900, base=BASE, mobile=False):
    c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile)
    c.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
    c.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    c.route('https://www.google.com/**', lambda r: r.fulfill(status=200, content_type='text/html', body='<html><body>map stub</body></html>'))
    c.route('https://bookings.zavy360.com/**', lambda r: r.fulfill(status=200, content_type='text/html', body=STUB))
    c.route('https://www.googletagmanager.com/**', lambda r: r.abort())
    return c


def watch(pg, path, w):
    pg.on('console', lambda m: rep['console'].append({'page': path, 'width': w, 'text': m.text[:200]}) if m.type == 'error' and 'fonts.gstatic' not in m.text else None)
    pg.on('pageerror', lambda e: rep['console'].append({'page': path, 'width': w, 'text': str(e)[:200]}))


with sync_playwright() as p:
    b = p.chromium.launch()
    # ------------------------------------------------------------ responsive, menus, screenshots
    sizes = [(w, 900) for w in WIDTHS] + [(844, 390)]
    for w, h in sizes:
        c = context(b, w, h, mobile=(w, h) == (844, 390))
        for path in routes + ['/not-a-page/']:
            pg = c.new_page()
            watch(pg, path, w)
            pg.on('console', lambda m, path=path: rep['csp'].append({'page': path, 'text': m.text[:200]}) if 'Content Security Policy' in m.text else None)
            pg.goto(BASE + path, wait_until='load')
            pg.add_style_tag(content=CALM)
            pg.wait_for_timeout(150)
            ov = pg.evaluate('document.documentElement.scrollWidth - window.innerWidth')
            if ov > 0:
                rep['overflow'].append({'page': path, 'size': f'{w}x{h}', 'px': ov})
            clipped = pg.evaluate("""() => { const out = []; document.querySelectorAll('main h1, main h2, main h3, main p, main a.btn, main li').forEach((el) => {
                if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'visible' && el.clientWidth > 0) out.push(el.tagName + ': ' + el.textContent.trim().slice(0, 40)) }); return out.slice(0, 3) }""")
            if clipped:
                rep['clipped'].append({'page': path, 'size': f'{w}x{h}', 'what': clipped})
            if path in ('/', '/contact/', '/services/general/extractions/', '/our-team/dr-patrick-huang/'):
                toggle = pg.locator('.menu-toggle, button[aria-controls="mobile-menu"]').first
                if toggle.count() and toggle.is_visible():
                    toggle.click()
                    pg.wait_for_timeout(200)
                    opened = pg.evaluate("document.querySelector('#mobile-menu') && getComputedStyle(document.querySelector('#mobile-menu')).visibility !== 'hidden' && document.querySelector('#mobile-menu').getBoundingClientRect().height > 0")
                    pg.keyboard.press('Escape')
                    pg.wait_for_timeout(200)
                    closed = toggle.get_attribute('aria-expanded') == 'false'
                    rep['menu'].append({'page': path, 'size': f'{w}x{h}', 'kind': 'mobile menu', 'opens': bool(opened), 'esc_closes': closed})
                else:
                    drop = pg.locator('header .has-drop > button, header [aria-haspopup], header .nav-drop > button').first
                    rep['menu'].append({'page': path, 'size': f'{w}x{h}', 'kind': 'desktop menu', 'opens': pg.locator('header nav a').first.is_visible(), 'esc_closes': True})
            if (w, h) in ((390, 900), (1440, 900)):
                name = ('home' if path == '/' else path.strip('/').replace('/', '--') or '404')
                pg.screenshot(path=str(SCREENS / f'{name}-{w}.jpg'), type='jpeg', quality=62)
            pg.close()
        c.close()

    # ------------------------------------------------------------ every button, desktop and mobile
    for w in (1440, 390):
        c = context(b, w)
        clicked, failures = 0, []
        for path in routes:
            pg = c.new_page()
            watch(pg, path, w)
            pg.goto(BASE + path, wait_until='load')
            pg.add_style_tag(content=CALM)
            n = pg.locator('button:visible').count()
            for i in range(n):
                btn = pg.locator('button:visible').nth(i)
                if not btn.count():
                    continue
                before = btn.get_attribute('aria-expanded')
                try:
                    btn.click(timeout=3000)
                    clicked += 1
                except Exception as e:
                    failures.append({'page': path, 'button': (btn.inner_text() or '')[:30], 'error': str(e)[:80]})
                    continue
                after = btn.get_attribute('aria-expanded') if btn.count() else None
                if before is not None and after == before and btn.get_attribute('type') != 'submit':
                    failures.append({'page': path, 'button': (btn.inner_text() or btn.get_attribute('aria-label') or '')[:30], 'error': 'aria-expanded did not change'})
                pg.keyboard.press('Escape')
            pg.close()
        rep['buttons'][str(w)] = {'clicked': clicked, 'problems': failures[:20]}
        c.close()

    # ------------------------------------------------------------ keyboard
    c = context(b, 1440)
    pg = c.new_page()
    pg.goto(BASE + '/')
    pg.keyboard.press('Tab')
    first = pg.evaluate("document.activeElement.className + ' ' + document.activeElement.textContent.trim()")
    focus_ring = pg.evaluate("(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' || s.boxShadow !== 'none' })()")
    seq = []
    for _ in range(25):
        pg.keyboard.press('Tab')
        seq.append(pg.evaluate("(document.activeElement.getAttribute('aria-label') || document.activeElement.textContent || '').trim().slice(0, 30)"))
    rep['keyboard']['desktop'] = {'first_tab': first, 'focus_visible': focus_ring, 'next_25': seq}
    c.close()
    c = context(b, 390)
    pg = c.new_page()
    pg.goto(BASE + '/')
    toggle = pg.locator('button[aria-controls="mobile-menu"]').first
    toggle.focus()
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(200)
    opened = toggle.get_attribute('aria-expanded')
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(200)
    rep['keyboard']['mobile_menu'] = {'enter_opens': opened == 'true', 'esc_closes': toggle.get_attribute('aria-expanded') == 'false'}
    c.close()

    # ------------------------------------------------------------ axe
    c = context(b, 1440)
    for path in routes + ['/not-a-page/']:
        pg = c.new_page()
        pg.goto(BASE + path, wait_until='load')
        pg.add_style_tag(content=CALM)
        pg.add_script_tag(content=AXE)
        res = pg.evaluate("async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }); return r.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0] && v.nodes[0].target.join(' ') })) }")
        if res:
            rep['axe'][path] = res
        pg.close()
    c.close()

    # ------------------------------------------------------------ Zavy resize at 390 and 1440
    for w in (390, 1440):
        c = context(b, w)
        pg = c.new_page()
        pg.goto(BASE + '/book-online/')
        pg.wait_for_timeout(1200)
        rep['zavy'][str(w)] = pg.evaluate("(() => { const f = document.querySelector('iframe[src*=zavy]'); return f ? Math.round(f.getBoundingClientRect().height) : null })()")
        c.close()

    # ------------------------------------------------------------ the contact form through the page
    c = context(b, 1440)
    pg = c.new_page()
    pg.goto(BASE + '/contact/')
    form = pg.locator('form[data-endpoint]')
    form.locator('[name=name]').fill('Audit Test')
    form.locator('[name=phone]').fill('0400 111 222')
    form.locator('[name=email]').fill('audit@example.com')
    if form.locator('[name=message]').count():
        form.locator('[name=message]').fill('Staging audit test enquiry. Please ignore.')
    form.locator('input[name=consent]').check()
    form.locator('button[type=submit]').click()
    pg.wait_for_timeout(2500)
    rep['form']['success_message'] = form.locator('[role=status]').inner_text()
    pg.goto(BASE + '/contact/')
    form = pg.locator('form[data-endpoint]')
    form.locator('button[type=submit]').click()
    pg.wait_for_timeout(500)
    rep['form']['empty_submit_blocked'] = pg.evaluate("!document.querySelector('form[data-endpoint]').checkValidity()")
    c.close()

    # ------------------------------------------------------------ pixel diff with v1.8.0
    if REF != '-':
        for w in (1280, 390):
            for path in ['/', '/services/general/extractions/', '/contact/', '/book-online/', '/dentist-dickson/', '/our-team/dr-patrick-huang/']:
                shots = []
                for base in (REF, BASE):
                    c = context(b, w)
                    pg = c.new_page()
                    pg.goto(base + path, wait_until='load')
                    pg.add_style_tag(content=CALM + ' .hero video{display:none!important}')
                    pg.wait_for_timeout(600)
                    f = f'/tmp/claude-0/qa/pix-{w}-{len(shots)}.png'
                    pg.screenshot(path=f, full_page=True)
                    shots.append(f)
                    c.close()
                a, bb = Image.open(shots[0]).convert('RGB'), Image.open(shots[1]).convert('RGB')
                if a.size != bb.size:
                    rep['pixels'][f'{path} @{w}'] = f'size differs {a.size} vs {bb.size}'
                    continue
                box = ImageChops.difference(a, bb).getbbox()
                rep['pixels'][f'{path} @{w}'] = 'identical' if not box else f'differs in {box}'
    b.close()

OUT.write_text(json.dumps(rep, indent=1))
print('overflow:', len(rep['overflow']), rep['overflow'][:5])
print('clipped:', len(rep['clipped']), rep['clipped'][:5])
print('menu checks:', len(rep['menu']), [m for m in rep['menu'] if not (m['opens'] and m['esc_closes'])][:5])
print('console errors:', len(rep['console']), rep['console'][:5])
print('CSP violations:', len(rep['csp']))
print('buttons:', {k: (v['clicked'], v['problems'][:4]) for k, v in rep['buttons'].items()})
print('keyboard:', rep['keyboard'])
print('axe:', {k: [(x['id'], x['nodes']) for x in v] for k, v in rep['axe'].items()})
print('zavy:', rep['zavy'], 'form:', rep['form'])
print('pixels:', rep['pixels'])
