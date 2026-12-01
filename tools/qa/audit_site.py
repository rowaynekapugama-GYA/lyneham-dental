"""
Staging audit, the parts that read the site over HTTP (no browser):

    python3 tools/qa/audit_site.py <base url> <out json> [<coverage json from dashboard_e2e.py>]

Page inventory, orphans, the 404, placeholders, every link and button address, asset hosts, image sizes,
title and description lengths, the v1.8.0 SEO items (canonicals, sharing tags, schema, sitemap, robots,
staging noindex) and a facts check across every page and the schema. Sends Host: lynehamdentalcare.com.au,
and Host: lyneham-dental.vercel.app for the staging checks.
"""
import collections
import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import urljoin, urlsplit

import requests
from bs4 import BeautifulSoup

BASE = sys.argv[1].rstrip('/')
OUT = Path(sys.argv[2])
COVER = json.loads(Path(sys.argv[3]).read_text()) if len(sys.argv) > 3 else {}
HOST, STAGING = 'lynehamdentalcare.com.au', 'lyneham-dental.vercel.app'
LIVE = 'https://' + HOST
S = requests.Session()
S.trust_env = False


def get(path, host=HOST):
    return S.get(BASE + path, headers={'Host': host}, allow_redirects=False, timeout=20)


def follow(path, host=HOST, hops=5):
    chain = []
    for _ in range(hops):
        r = get(path, host)
        chain.append((path, r.status_code))
        if r.status_code in (301, 302, 307, 308):
            path = urlsplit(urljoin(LIVE + path, r.headers['Location'])).path or '/'
            continue
        return r, chain
    return r, chain


rep = {}
sitemap = get('/sitemap.xml').text
sm = re.findall(r'<loc>https://lynehamdentalcare\.com\.au(/[^<]*)</loc><lastmod>([^<]*)</lastmod>', sitemap)
sm_urls = [u for u, _ in sm]
routes = json.loads(Path('src/generated/site-routes.json').read_text())['routes']
pages, links_to, all_links, all_assets, buttons = {}, collections.defaultdict(set), [], collections.defaultdict(set), []
for path in routes:
    r = get(path)
    soup = BeautifulSoup(r.text, 'html.parser')
    t = soup.title.string if soup.title else ''
    d = (soup.find('meta', attrs={'name': 'description'}) or {}).get('content', '')
    canon = (soup.find('link', rel='canonical') or {}).get('href', '')
    robots = (soup.find('meta', attrs={'name': 'robots'}) or {}).get('content', '')
    h1 = [re.sub(r'\s+', ' ', x.get_text()).strip() for x in soup.find_all('h1')]
    og = {m['property']: m['content'] for m in soup.find_all('meta', attrs={'property': True})}
    tw = {m['name']: m['content'] for m in soup.find_all('meta', attrs={'name': re.compile('^twitter:')})}
    schema = []
    for sc in soup.find_all('script', type='application/ld+json'):
        try:
            schema.append(json.loads(sc.string))
        except Exception as e:
            schema.append({'@type': f'PARSE ERROR {e}'})
    key = 'home' if path == '/' else path.strip('/').replace('/', '--')
    cov = COVER.get(key)
    pages[path] = {
        'status': r.status_code, 'title': t, 'title_len': len(t), 'desc': d, 'desc_len': len(d), 'h1': h1, 'canonical': canon,
        'robots': robots, 'in_sitemap': path in sm_urls, 'og': og, 'twitter': tw, 'schema': [s.get('@type') for s in schema],
        'editable': f"{cov['covered']}/{cov['total']} words, {cov['imgs'] - len(cov['images'])}/{cov['imgs']} photos" if cov else '',
        'html': r.text,
    }
    for a in soup.find_all('a', href=True):
        href = a['href']
        all_links.append((path, href, re.sub(r'\s+', ' ', a.get_text()).strip()[:50], a.has_attr('data-book'), ' '.join(a.get('class', []))))
        u = urlsplit(href)
        if not u.scheme and not u.netloc and href.startswith('/'):
            links_to[u.path].add(path)
    for b in soup.find_all('button'):
        buttons.append((path, re.sub(r'\s+', ' ', b.get_text()).strip()[:40], b.get('type'), b.get('aria-controls'), b.get('aria-expanded')))
    for tag, attr in (('img', 'src'), ('script', 'src'), ('link', 'href'), ('iframe', 'src'), ('source', 'srcset'), ('img', 'srcset')):
        for el in soup.find_all(tag):
            v = el.get(attr)
            if not v:
                continue
            for part in (v.split(',') if attr == 'srcset' else [v]):
                u = part.strip().split(' ')[0]
                all_assets[urlsplit(urljoin(LIVE + path, u)).netloc or HOST].add(u if urlsplit(u).netloc else urljoin('/', u))

# 404
r404 = get('/this-page-does-not-exist/')
rep['404'] = {'status': r404.status_code, 'branded': 'Page not found' in r404.text or 'page you were looking for' in r404.text.lower(), 'robots_meta': re.search(r'<meta name="robots" content="([^"]+)"', r404.text).group(1) if '<meta name="robots"' in r404.text else ''}

# inventory
inv = []
for p, v in sorted(pages.items(), key=lambda kv: (kv[0] != '/', kv[0])):
    notes = []
    if not v['in_sitemap'] and not v['robots']:
        notes.append('not in sitemap')
    if v['robots']:
        notes.append(f"robots: {v['robots']}")
    if v['canonical'] != LIVE + p:
        notes.append('canonical differs')
    inv.append({k: v[k] for k in ('status', 'title', 'title_len', 'desc_len', 'h1', 'canonical', 'in_sitemap', 'editable')} | {'path': p, 'notes': '; '.join(notes)})
rep['inventory'] = inv

# orphans: pages that no other page links to
rep['orphans'] = [p for p in pages if p != '/' and not (links_to.get(p, set()) - {p})]

# placeholders and leftovers
PH = re.compile(r'lorem|ipsum|placeholder|\bTBC\b|\bTBD\b|\bTODO\b|coming soon|loads here|\[(?:name|insert|photo)|example\.com|xxx', re.I)
ph = []
for p, v in pages.items():
    text = BeautifulSoup(v['html'], 'html.parser')
    for s in text(['script', 'style']):
        s.decompose()
    for m in PH.finditer(text.get_text(' ')):
        ctx = text.get_text(' ')[max(0, m.start() - 60):m.end() + 40]
        ph.append({'page': p, 'match': m.group(0), 'context': re.sub(r'\s+', ' ', ctx).strip()})
    for m in re.finditer(r'(?:placeholder|alt)="([^"]*(?:placeholder|lorem|TBC)[^"]*)"', v['html'], re.I):
        ph.append({'page': p, 'match': m.group(1), 'context': 'attribute'})
rep['placeholders'] = ph

# links and buttons
seen, broken, chains, bad_tel, bad_book, vercel, drupal = {}, [], [], [], [], [], []
DRUPAL = re.compile(r'^/(?:node(?:/|$)|service/|news(?:/|$)|taxonomy|tags|user|comment|search|sites/default/files|our-team-dr-|rss\.xml|portfolio|smile-gallery|implant-restorations$|clear-aligners$)')
for page, href, text, is_book, cls in all_links:
    u = urlsplit(href)
    if u.scheme == 'tel':
        if href != 'tel:0262491785':
            bad_tel.append((page, href, text))
        continue
    if u.scheme in ('mailto',):
        continue
    if 'vercel.app' in href:
        vercel.append((page, href))
    if is_book and href != '/book-online/':
        bad_book.append((page, href, text))
    if u.netloc and u.netloc not in (HOST, 'www.' + HOST):
        continue
    if href.startswith('#'):
        continue
    target = u.path or '/'
    if u.netloc:
        drupal.append((page, href)) if DRUPAL.match(target) else None
    if DRUPAL.match(target):
        drupal.append((page, href))
    if target not in seen:
        rr, chain = follow(target)
        seen[target] = (rr.status_code, chain)
    st, chain = seen[target]
    if st != 200:
        broken.append((page, href, st))
    if len(chain) > 1:
        chains.append((page, href, chain))
book_texts = collections.Counter(text for _p, _h, text, b, _c in all_links if b)
rep['links'] = {
    'total_links': len(all_links), 'unique_internal_targets': len(seen), 'broken': broken, 'redirecting': chains,
    'tel_not_0262491785': bad_tel, 'tel_links': sum(1 for _p, h, *_ in all_links if h.startswith('tel:')),
    'book_buttons': sum(1 for x in all_links if x[3]), 'book_not_to_book_online': bad_book, 'book_button_wording': dict(book_texts),
    'links_to_vercel_app': vercel, 'links_to_old_drupal_addresses': drupal,
    'external_links': sorted({h for _p, h, *_ in all_links if urlsplit(h).netloc and urlsplit(h).netloc not in (HOST, 'www.' + HOST)}),
    'buttons': len(buttons), 'button_kinds': dict(collections.Counter((b[1] or '(icon)') for b in buttons).most_common(15)),
}

# assets
hosts = {h: sorted(v)[:8] for h, v in all_assets.items()}
css = get('/styles.css').text
css_hosts = sorted(set(re.findall(r'url\((?:["\']?)(https?://[^/"\')]+)', css)))
js = get('/main.js').text
js_hosts = sorted(set(re.findall(r'https?://([a-z0-9.-]+)', js)))
big = sorted(((p.stat().st_size, '/' + str(p.relative_to('public'))) for p in Path('public').rglob('*') if p.is_file() and p.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.avif') and p.stat().st_size > 300_000), reverse=True)
rep['assets'] = {'hosts_in_pages': hosts, 'hosts_in_css': css_hosts, 'hosts_in_main_js': js_hosts, 'images_over_300kb': [{'file': f, 'kb': round(s / 1024)} for s, f in big],
                 'missing_local_assets': sorted({a for a in all_assets.get(HOST, set()) if a.startswith('/') and get(urlsplit(a).path).status_code != 200})}

# lengths
rep['title_outside_50_60'] = sorted([(p, v['title_len'], v['title']) for p, v in pages.items() if not 50 <= v['title_len'] <= 60])
rep['desc_outside_140_160'] = sorted([(p, v['desc_len']) for p, v in pages.items() if not 140 <= v['desc_len'] <= 160])

# v1.8.0 SEO items
types = collections.Counter(t for v in pages.values() for t in v['schema'])
dentists = {json.dumps(json.loads(m), sort_keys=True) for v in pages.values() for m in re.findall(r'<script type="application/ld\+json">\n(\{\n "@context": "https://schema.org",\n "@type": "Dentist"[\s\S]*?)\n</script>', v['html'])}
faq_mismatch = []
for p, v in pages.items():
    if 'FAQPage' not in v['schema']:
        continue
    soup = BeautifulSoup(v['html'], 'html.parser')
    qs = [re.sub(r'\s+', ' ', s.get_text()).strip() for s in soup.select('details summary')]
    sch = next(json.loads(x.string) for x in soup.find_all('script', type='application/ld+json') if '"FAQPage"' in x.string)
    names = [re.sub(r'\s+', ' ', q['name']).strip() for q in sch['mainEntity']]
    if [q for q in qs if q] != names:
        faq_mismatch.append(p)
staging = get('/', STAGING)
rep['seo'] = {
    'pages_200': sum(1 for v in pages.values() if v['status'] == 200), 'pages': len(pages),
    'one_h1_each': all(len(v['h1']) == 1 for v in pages.values()),
    'canonical_self_apex': [p for p, v in pages.items() if v['canonical'] != LIVE + p],
    'og_complete': [p for p, v in pages.items() if not all(k in v['og'] for k in ('og:title', 'og:description', 'og:url', 'og:image', 'og:type'))],
    'og_image_absolute_jpeg': sorted({v['og'].get('og:image') for v in pages.values()}),
    'og_url_equals_canonical': [p for p, v in pages.items() if v['og'].get('og:url') != v['canonical']],
    'twitter_card': sorted({v['twitter'].get('twitter:card', 'MISSING') for v in pages.values()}),
    'schema_counts': dict(types), 'dentist_blocks_identical': len(dentists) == 1, 'faq_schema_matches_page': not faq_mismatch, 'faq_mismatch': faq_mismatch,
    'breadcrumb_on_inner_pages': sum(1 for p, v in pages.items() if p != '/' and 'BreadcrumbList' in v['schema']),
    'sitemap_urls': len(sm), 'sitemap_all_200_and_indexable': all(pages.get(u, {}).get('status') == 200 and not pages.get(u, {}).get('robots') for u in sm_urls),
    'sitemap_lastmod_dates': sorted({lm for _u, lm in sm}), 'sitemap_has_blog': '/blog/' in sm_urls, 'sitemap_has_admin': any(u.startswith(('/admin', '/cms', '/api')) for u in sm_urls),
    'blog_robots': pages['/blog/']['robots'], 'robots_txt': get('/robots.txt').text,
    'staging_header_noindex': staging.headers.get('X-Robots-Tag'), 'production_header': get('/').headers.get('X-Robots-Tag'),
    'admin_noindex_header': get('/admin/login').headers.get('X-Robots-Tag'), 'cms_noindex_header': get('/cms').headers.get('X-Robots-Tag'),
    'hsts': get('/').headers.get('Strict-Transport-Security'), 'csp_public_present': bool(get('/').headers.get('Content-Security-Policy')),
}

# facts
FACTS = {'phone': '02 6249 1785', 'tel': 'tel:0262491785', 'address': '45 Hall Street', 'postcode': '2602', 'hours': '8.30am to 5.30pm', 'abn': '80 436 631 241', 'cdbs': 'aged 2 to 17', 'email': 'admin@lynehamdentalcare.com.au'}
other_phones = collections.Counter()
for p, v in pages.items():
    for m in re.findall(r'\(?0\d\)?[ \d]{8,12}\d', BeautifulSoup(v['html'], 'html.parser').get_text(' ')):
        if re.sub(r'\D', '', m) != '0262491785':
            other_phones[m.strip()] += 1
dent = json.loads(next(iter(dentists))) if dentists else {}
team_pages = {p: pages[p]['h1'] for p in pages if p.startswith('/our-team/') and p != '/our-team/'}
rep['facts'] = {
    'every_page_has': {k: sum(1 for v in pages.values() if val in v['html']) for k, val in FACTS.items()},
    'other_phone_numbers_on_pages': dict(other_phones),
    'schema_dentist': {k: dent.get(k) for k in ('name', 'telephone', 'email', 'address', 'openingHoursSpecification', 'areaServed', 'isAcceptingNewPatients', 'hasMap')},
    'team_profiles': team_pages,
    'team_order_on_our_team': list(dict.fromkeys(re.findall(r'Dr [A-Z][a-zA-Z-]* [A-Z][a-zA-Z]*', pages['/our-team/']['html'].split('<main', 1)[1]))),
}
for v in pages.values():
    v.pop('html', None)
OUT.write_text(json.dumps(rep, indent=1, ensure_ascii=False))
print('written', OUT)
print('pages', rep['seo']['pages'], 'all 200:', rep['seo']['pages_200'] == rep['seo']['pages'], '| 404:', rep['404'])
print('orphans', rep['orphans'], '| placeholders', len(ph), '| broken links', len(broken), '| chains', len(chains), '| tel bad', len(bad_tel), '| book bad', len(bad_book), '| vercel', len(vercel), '| drupal', len(drupal))
print('asset hosts', list(hosts), 'css', css_hosts, 'js', js_hosts, '| images > 300 KB', len(big))
print('titles outside 50-60:', len(rep['title_outside_50_60']), '| descriptions outside 140-160:', len(rep['desc_outside_140_160']))
print(json.dumps({k: v for k, v in rep['seo'].items() if k not in ('robots_txt',)}, indent=0)[:3000])
