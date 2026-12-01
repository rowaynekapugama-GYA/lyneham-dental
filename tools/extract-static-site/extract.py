"""One-off: turn the approved Lyneham Dental Care static site (v1.8.0) into the dashboard's content model.

    python3 -I tools/extract-static-site/extract.py <v1.8.0 site folder> content

Writes:
  content/chrome.json          the shared head, header and footer (footer wording is editable from any page)
  content/site-settings.json   practice details, hours, booking and map links, tracking, SEO defaults
  content/pages/<key>.json     one per page: SEO, the header link marked as current, sections and their values
  content/templates/<key>.json one per page: each section's original HTML with {{fN}} placeholders

Every value is a slice of the original source, and practice details become {{site:...}} tokens,
so the renderer (src/render) puts each page back together byte for byte. `npm run qa:parity`
renders content/ and compares every page with the release; it must report 42 of 42 identical.
Kept in the repo so the conversion can be checked or repeated (adapted from Precision Dental's).
"""
import glob
import html
import json
import os
import re
import sys
from collections import Counter, OrderedDict

sys.path.insert(0, os.path.dirname(__file__))
from htmltree import parse, has_text  # noqa: E402

SITE = sys.argv[1]
OUT = sys.argv[2]
ORIGIN = 'https://lynehamdentalcare.com.au'

BOOKING = 'https://bookings.zavy360.com/booking/lynehamdentalcare/locations/34a0f83b-1793-4307-8b63-6accc1ebb4ad/reasons'
MAP_EMBED = 'https://www.google.com/maps?q=Lyneham+Dental+Care,+45+Hall+Street,+Lyneham+ACT+2602&amp;output=embed'
MAP_LINK = 'https://www.google.com/maps/place/Lyneham+Dental+Care/data=!4m2!3m1!1s0x0:0x88be657c269b8f4d'

# Practice details, longest first. Each literal is exactly what the token renders to.
TOKENS = [
    (BOOKING, '{{site:bookingUrl}}'),
    (MAP_EMBED, '{{site:mapEmbed}}'),
    (MAP_LINK, '{{site:mapLink}}'),
    ('45 Hall Street, Lyneham, ACT 2602 (at the Lyneham Shops)', '{{site:addressFull}}'),
    ('45 Hall Street, Lyneham ACT 2602', '{{site:address}}'),
    ('45 Hall Street', '{{site:street}}'),
    ('mailto:admin@lynehamdentalcare.com.au', 'mailto:{{site:email}}'),
    ('admin@<wbr>lynehamdentalcare.com.au', '{{site:emailWrap}}'),
    ('admin@lynehamdentalcare.com.au', '{{site:email}}'),
    ('tel:0262491785', 'tel:{{site:phoneTel}}'),
    ('02 6249 1785', '{{site:phone}}'),
    ('Monday to Friday, 8.30am to 5.30pm', '{{site:hoursSummary}}'),
    ('Mon to Fri, 8.30am to 5.30pm', '{{site:hoursShort}}'),
    ('8.30am to 5.30pm', '{{site:hoursTimes}}'),
    ('80 436 631 241', '{{site:abn}}'),
    ('aged 2 to 17', 'aged {{site:cdbsAges}}'),
]


def tokenise(s):
    for lit, tok in TOKENS:
        s = s.replace(lit, tok)
    return s


def write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, indent=2, ensure_ascii=False)
        f.write('\n')


SETTINGS = OrderedDict([
    ('practiceName', 'Lyneham Dental Care'),
    ('phone', '02 6249 1785'),
    ('email', 'admin@lynehamdentalcare.com.au'),
    ('address', OrderedDict([
        ('street', '45 Hall Street'),
        ('suburb', 'Lyneham'),
        ('state', 'ACT'),
        ('postcode', '2602'),
        ('landmark', 'at the Lyneham Shops'),
    ])),
    ('hours', [OrderedDict([('day', d), ('open', d not in ('Saturday', 'Sunday')),
                            ('opens', '08:30' if d not in ('Saturday', 'Sunday') else ''),
                            ('closes', '17:30' if d not in ('Saturday', 'Sunday') else '')])
               for d in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')]),
    ('abn', '80 436 631 241'),
    ('cdbsAges', '2 to 17'),
    ('areaServed', 'Canberra'),
    ('acceptingNewPatients', True),
    ('bookingUrl', BOOKING.replace('&amp;', '&')),
    ('mapLink', MAP_LINK),
    ('mapEmbed', MAP_EMBED.replace('&amp;', '&')),
    ('mapCid', '9853424618631302989'),
    ('logo', '/logo.png'),
    ('schemaImage', '/images/hero-a.webp'),
    # GA4 and the Meta Pixel are added inside Tag Manager, so the container ID is the only tracking setting
    ('tracking', OrderedDict([('gtmId', '')])),
    ('hideFromGoogle', False),
    ('seoDefaults', OrderedDict([('ogImage', '/images/og-lyneham-dental-care.jpg')])),
])

# ------------------------------------------------------------------ the shell
HEAD_RE = re.compile(
    r'^<!DOCTYPE html>\n<html lang="en-AU" class="no-js">\n<head>\n<meta charset="utf-8">\n'
    r'<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    r'<title>(?P<title>.*?)</title>\n<meta name="description" content="(?P<desc>[^"]*)">\n'
    r'(?P<robots><meta name="robots" content="(?P<robotsv>[^"]*)">\n)?'
    r'<link rel="canonical" href="(?P<canon>[^"]*)">\n<meta property="og:type" content="website">\n'
    r'<meta property="og:title" content="(?P<ogt>[^"]*)">\n<meta property="og:description" content="(?P<ogd>[^"]*)">\n'
    r'<meta property="og:url" content="(?P<ogu>[^"]*)">\n<meta property="og:image" content="(?P<ogi>[^"]*)">\n'
    r'(?P<rest>.*?)'
    r'(?P<schema>(?:<script type="application/ld\+json">\n.*?\n</script>\n)*)</head>\n$', re.S)

HEAD_TEMPLATE_REST = None


def esc(s):
    return html.escape(s, quote=True)


# ------------------------------------------------------------ field extraction
INLINE = {'a', 'b', 'strong', 'em', 'i', 'span', 'br', 'small', 'sup', 'sub', 'mark', 'abbr',
          'time', 'u', 's', 'code', 'q', 'cite', 'wbr'}
DECOR_CLASSES = {'chev', 'num-dot', 'hp', 'sr-skip'}


def classes(n):
    return set((n.attrs.get('class') or '').split())


def is_decor(n):
    if n.kind in ('raw', 'comment'):
        return True
    if n.kind == 'text':
        return not n.text.strip()
    if classes(n) & DECOR_CLASSES:
        return True
    if n.tag in ('img', 'iframe', 'input', 'textarea', 'select'):
        return True
    return not has_text(n)


def all_inline(n):
    for c in n.children:
        if c.kind in ('text', 'raw', 'comment'):
            continue
        if is_decor(c):
            continue
        if c.tag not in INLINE or not all_inline(c):
            return False
    return True


def direct_text(n):
    return any(c.kind == 'text' and c.text.strip() for c in n.children)


def token_only(v):
    rest = re.sub(r'\{\{site:[a-zA-Z]+\}\}', '', v)
    rest = re.sub(r'<[^>]+>', '', rest)
    return not re.sub(r'[\s.,:;·|()-]+', '', html.unescape(rest))


def plain(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s))).strip()


def label_for(n):
    c = classes(n)
    t = n.tag
    if t == 'h1':
        return 'Main heading'
    if t == 'h2':
        return 'Heading'
    if t in ('h3', 'h4', 'h5', 'h6'):
        return 'Subheading'
    if t == 'p':
        if 'eyebrow' in c:
            return 'Small heading above'
        if 'disclaimer' in c:
            return 'Disclaimer wording'
        return 'Paragraph'
    if t == 'li':
        par = n.parent
        if par is not None and 'crumbs' in classes(par):
            return 'Page name in the breadcrumb'
        return 'List item'
    if t == 'summary':
        return 'Question'
    if t == 'a':
        return 'Button wording' if 'btn' in c else 'Link wording'
    if t == 'button':
        return 'Button wording'
    if t in ('strong', 'b'):
        return 'Bold text'
    if t == 'figcaption':
        return 'Caption'
    if t == 'label':
        return 'Form label'
    if t == 'option':
        return 'Choice in the list'
    if t == 'small':
        return 'Small print'
    if t == 'blockquote':
        return 'Quote'
    if t == 'span':
        par = n.parent
        if par is not None and par.tag == 'li':
            return 'List item'
        return 'Text'
    if t == 'div' and 'lead' in c:
        return 'Introduction'
    return 'Text'


def group_for(n, sec_node):
    parts = []
    cur = n.parent
    while cur is not None and cur is not sec_node:
        par = cur.parent
        if par is not None and cur.kind == 'el':
            state = {'open', 'active', 'rv', 'd1', 'd2', 'd3', 'd4'}

            def base(el):
                return [c for c in (el.attrs.get('class') or '').split() if c not in state][:1]
            first = base(cur)
            sibs = [c for c in par.children if c.kind == 'el' and c.tag == cur.tag and base(c) == first]
            groupable = bool(first) or cur.tag in ('article', 'div', 'tr', 'figure', 'li', 'details')
            if len(sibs) >= 2 and groupable and cur.tag not in ('p', 'h2', 'h3', 'br', 'strong', 'b'):
                parts.append(sibs.index(cur) + 1)
        cur = par
    return '.'.join(str(p) for p in reversed(parts)) if parts else None


class Extractor:
    """Finds every editable value in one section, as exact source ranges."""

    def __init__(self, src, sec_node):
        self.src = src
        self.sec = sec_node
        self.ranges = []   # (start, end, key, prop)
        self.defs = OrderedDict()
        self.values = OrderedDict()
        self.n = 0

    def new_field(self, typ, label, node):
        self.n += 1
        key = f'f{self.n}'
        d = OrderedDict([('type', typ), ('label', label)])
        g = group_for(node, self.sec)
        if g:
            d['group'] = g
        self.defs[key] = d
        self.values[key] = OrderedDict()
        return key

    def take(self, start, end, key, prop):
        self.ranges.append((start, end, key, prop))
        self.values[key][prop] = self.src[start:end]

    def text_range(self, a, b, node, label):
        seg = self.src[a:b]
        lead = len(seg) - len(seg.lstrip())
        trail = len(seg) - len(seg.rstrip())
        a2, b2 = a + lead, b - trail
        if a2 >= b2:
            return
        val = self.src[a2:b2]
        if token_only(val):
            return
        key = self.new_field('rich' if '<' in val else 'text', label, node)
        self.take(a2, b2, key, 'value')

    def visit(self, n):
        if n.kind in ('raw', 'comment'):
            return
        if n.kind == 'text':
            if n.text.strip():
                self.text_range(n.start, n.end, n, label_for(n.parent))
            return
        if n.tag == 'img':
            sp = n.attr_spans
            if 'src' in sp and '{{' not in n.attrs.get('src', ''):
                key = self.new_field('image', 'Photo', n)
                self.take(sp['src'][0], sp['src'][1], key, 'src')
                if 'alt' in sp:
                    self.take(sp['alt'][0], sp['alt'][1], key, 'alt')
                if 'srcset' in sp:
                    self.take(sp['srcset'][0], sp['srcset'][1], key, 'srcset')
            return
        if n.tag in ('input', 'textarea', 'br', 'hr', 'iframe', 'svg'):
            return
        if n.tag == 'a':
            href = n.attrs.get('href') or ''
            if ('href' in n.attr_spans and href and 'data-book' not in n.attrs
                    and not href.startswith(('tel:', 'mailto:', '#')) and '{{' not in href):
                inner = self.src[n.open_end:n.close_start]
                hm = re.search(r'<h[1-6][^>]*>(.*?)</h[1-6]>', inner, re.S)
                words = plain(re.sub(r'<[^>]+>', ' ', hm.group(1) if hm else inner)) or 'Link'
                key = self.new_field('href', ('Button: ' if 'btn' in classes(n) else 'Link: ') + words[:60], n)
                self.take(n.attr_spans['href'][0], n.attr_spans['href'][1], key, 'href')
        if classes(n) & DECOR_CLASSES:
            return
        if not has_text(n):
            for c in n.children:
                if c.kind == 'el':
                    self.visit(c)
            return
        texty = [c for c in n.children if not is_decor(c)]
        container = (not direct_text(n) and len(texty) >= 2) or not all_inline(n)
        if container:
            for c in n.children:
                self.visit(c)
            return
        runs, cur = [], []
        for c in n.children:
            if is_decor(c) and c.kind != 'text':
                if cur:
                    runs.append(cur)
                    cur = []
                if c.kind == 'el':
                    self.visit(c)
                continue
            cur.append(c)
        if cur:
            runs.append(cur)
        for run in runs:
            if not any((c.kind == 'text' and c.text.strip()) or (c.kind == 'el' and has_text(c)) for c in run):
                continue
            els = [c for c in run if c.kind == 'el']
            txt = [c for c in run if c.kind == 'text' and c.text.strip()]
            if len(els) == 1 and not txt:
                self.visit(els[0])
                continue
            self.text_range(run[0].start, run[-1].end, n, label_for(n))


STATE_CLASSES = {'open', 'active', 'rv', 'd1', 'd2', 'd3', 'd4'}
LIST_TAGS = ('article', 'div', 'tr', 'figure', 'li', 'details', 'a')
ITEM_LABELS = {'details': 'Question', 'li': 'Point', 'tr': 'Row', 'figure': 'Photo', 'a': 'Card'}


def base_class(el):
    return [c for c in (el.attrs.get('class') or '').split() if c not in STATE_CLASSES][:1]


def find_lists(src, node, ranges, out):
    """Repeated cards, questions, rows and points that the dashboard can add, duplicate, reorder and remove.

    A list is two or more neighbouring elements of the same kind (tag and first class) that hold editable values,
    with only white space between them. Only the outermost lists are taken; breadcrumbs never are."""
    if node.kind != 'el':
        return
    if 'crumbs' in classes(node):
        return
    kids = [c for c in node.children if c.kind == 'el']
    i = 0
    found = False
    while i < len(kids):
        c = kids[i]
        j = i
        while (j + 1 < len(kids) and kids[j + 1].tag == c.tag and base_class(kids[j + 1]) == base_class(c)
               and not src[kids[j].end:kids[j + 1].start].strip()):
            j += 1
        run = kids[i:j + 1]
        holds = [r for r in run if any(r.start <= a and b <= r.end for a, b, _k, _p in ranges)]
        if len(run) >= 2 and len(holds) == len(run) and (c.tag in LIST_TAGS or base_class(c)) and c.tag not in ('p', 'h2', 'h3', 'br', 'strong', 'b', 'span', 'option'):
            out.append(run)
            found = True
        i = j + 1
    if found:
        listed = {id(r) for run in out for r in run}
        for c in kids:
            if id(c) not in listed:
                find_lists(src, c, ranges, out)
        return
    for c in kids:
        find_lists(src, c, ranges, out)


def extract_section(src, node):
    ex = Extractor(src, node)
    for c in node.children:
        ex.visit(c)
    # attributes of the section's own opening tag are never editable
    ex.ranges.sort(key=lambda r: r[0])
    for i in range(1, len(ex.ranges)):
        if ex.ranges[i][0] < ex.ranges[i - 1][1]:
            raise ValueError(f'overlapping field ranges at {ex.ranges[i][0]}')
    runs = []
    for c in node.children:
        find_lists(src, c, [(a, b, k, p) for a, b, k, p in ex.ranges], runs)
    runs.sort(key=lambda r: r[0].start)

    def region(a, b):
        out, pos = [], a
        for ra, rb, key, prop in ex.ranges:
            if ra < a or rb > b:
                continue
            out.append(src[pos:ra])
            out.append('{{' + key + ('' if prop == 'value' else '.' + prop) + '}}')
            pos = rb
        out.append(src[pos:b])
        return ''.join(out)

    pieces, pos, lists = [], node.start, OrderedDict()
    for n, run in enumerate(runs, 1):
        lid = f'L{n}'
        pieces.append(region(pos, run[0].start))
        pieces.append('{{#' + lid + '}}')
        items = OrderedDict()
        for k, el in enumerate(run, 1):
            items[str(k)] = region(el.start, el.end)
        seps = [src[run[k - 1].end:run[k].start] for k in range(1, len(run))]
        label = ITEM_LABELS.get(run[0].tag, 'Card')
        lists[lid] = OrderedDict([('label', label), ('items', items), ('seps', seps)])
        pos = run[-1].end
    pieces.append(region(pos, node.end))
    template = ''.join(pieces)
    # renumber in document order
    order = []
    for _a, _b, key, _p in ex.ranges:
        if key not in order:
            order.append(key)
    mapping = {k: f'f{i}' for i, k in enumerate(order, 1)}
    ren = lambda t: re.sub(r'\{\{(f\d+)((?:\.[a-z]+)?)\}\}', lambda m: '{{' + mapping[m.group(1)] + m.group(2) + '}}', t)
    template = ren(template)
    for lst in lists.values():
        for k in lst['items']:
            lst['items'][k] = ren(lst['items'][k])
    defs = OrderedDict((mapping[k], ex.defs[k]) for k in order)
    values = OrderedDict((mapping[k], ex.values[k]) for k in order)
    counts = Counter(d.get('group') for d in defs.values() if d.get('group'))
    for d in defs.values():
        if d.get('group') and counts[d['group']] < 2:
            del d['group']
    return template, defs, values, lists


BLOCK_NAMES = {
    'hero': 'Home page banner', 'pageHero': 'Page header', 'cards': 'Information', 'faq': 'Questions and answers',
    'practiceFeature': 'Practice feature band', 'serviceTiles': 'Related treatments', 'disclaimer': 'Disclaimer',
    'stats': 'Numbers', 'whyChoose': 'Why patients choose us', 'visit': 'Visit us', 'intro': 'Introduction',
    'profile': 'Dentist profile', 'relatedTeam': 'Other dentists', 'team': 'Our team', 'split': 'Text and photo',
    'welcome': 'Welcome', 'articleFeed': 'Articles', 'zavyBooking': 'Online booking', 'contact': 'Contact details and form',
    'map': 'Map', 'serviceCategories': 'Treatment categories', 'legal': 'Policy text', 'emergencyCallout': 'Emergency notice',
    'notFound': 'Page not found message',
}


def first_heading(src, node):
    m = re.search(r'<h([1-3])[^>]*>(.*?)</h\1>', src[node.start:node.end], re.S)
    return plain(m.group(2)) if m else ''


GROUPS = [
    (r'^/$|^/about-us/$|^/contact/$|^/book-online/$|^/services/$|^/blog/$', 'Main pages'),
    (r'^/services/', 'Treatments and services'),
    (r'^/our-team/', 'Team'),
    (r'^/dentist-', 'Suburb pages'),
]


def page_name(url, mainhtml, title):
    """The page's name in the dashboard: the first part of its title in Google ("Tooth Extractions")."""
    if url == '/':
        return 'Home'
    if url is None:
        return 'Page not found (404)'
    return plain(html.unescape(title).split(' | ')[0])


def group_of(url):
    for pat, g in GROUPS:
        if re.search(pat, url or ''):
            return g
    return 'Legal and practice information'


def main():
    files = sorted(os.path.relpath(p, SITE) for p in glob.glob(f'{SITE}/**/index.html', recursive=True)
                   if not os.path.relpath(p, SITE).startswith(('docs/', 'tools/', 'node_modules/', 'public/')))
    files.append('404.html')
    pre_ref = post_ref = head_rest = mid_std = None
    lastmods = dict(re.findall(r'<loc>https://lynehamdentalcare\.com\.au(/[^<]*)</loc><lastmod>([^<]*)', open(f'{SITE}/sitemap.xml').read()))
    pages = []
    for rel in files:
        src = tokenise(open(os.path.join(SITE, rel), encoding='utf-8').read())
        url = '/' if rel == 'index.html' else (None if rel == '404.html' else '/' + rel[:-len('index.html')])
        key = 'home' if url == '/' else ('404' if url is None else url.strip('/').replace('/', '--'))
        b = src.index('<body')
        bend = src.index('>', b) + 1
        mo = src.index('<main id="main">')
        mend = mo + len('<main id="main">')
        me = src.index('</main>')
        head, body_tag, pre, mainhtml, post = src[:b], src[b:bend], src[bend:mend], src[mend:me], src[me:]
        m = HEAD_RE.match(head + '')
        if not m:
            raise SystemExit(f'head did not match in {rel}')
        rest = m.group('rest')
        std_rest = rest.replace('<link rel="preconnect" href="https://bookings.zavy360.com">\n', '')
        head_extra = rest[len(std_rest):] if rest != std_rest else ''
        if head_extra and not rest.endswith(head_extra):
            raise SystemExit(f'unexpected head extra in {rel}')
        if head_rest is None:
            head_rest = std_rest
        elif std_rest != head_rest:
            raise SystemExit(f'head differs in {rel}')
        title, desc = m.group('title'), html.unescape(m.group('desc'))
        if esc(title) != m.group('ogt') or m.group('desc') != m.group('ogd') or m.group('canon') != m.group('ogu'):
            raise SystemExit(f'og tags differ in {rel}')
        schema_types = [json.loads(x)['@type'] for x in re.findall(r'<script type="application/ld\+json">\n(.*?)\n</script>', m.group('schema'), re.S)]
        canonical_default = ORIGIN + (url or '/404/')
        # the header: the link marked as the current page
        cur = re.search(r'<a [^>]*?href="[^"]*"(?= aria-current="page")', pre)
        nav_current = cur.group(0) if cur else ''
        neutral = pre.replace(' aria-current="page"', '', 1) if cur else pre
        if pre_ref is None:
            pre_ref = neutral
        elif neutral != pre_ref:
            raise SystemExit(f'header differs in {rel}')
        tail = ''
        post_body = post
        if post.endswith('\n\n'):
            tail = '\n'
            post_body = post[:-1]
        # small one-page oddities around the footer are kept exactly (Book Online has a second </main>
        # and a blank line before the script): stored as the page's own text before the footer and before the script
        f_at = post_body.index('<footer')
        s_at = post_body.index('<script src="/main.js"></script>')
        post_lead = post_body[:f_at]
        lead_std = '</main>\n'
        mid = post_body[post_body.index('</footer>') + len('</footer>'):s_at]
        post_mid = mid
        if post_ref is None:
            post_ref = lead_std + post_body[f_at:]
            mid_std = mid
        norm = lead_std + post_body[f_at:].replace(mid, mid_std, 1)
        if norm != post_ref:
            raise SystemExit(f'footer differs in {rel}')
        post_over = OrderedDict()
        if post_lead != lead_std:
            post_over['lead'] = post_lead
        if post_mid != mid_std:
            post_over['mid'] = post_mid
        # sections
        root = parse(src, mend, me)
        sections, templates, pos = [], OrderedDict(), mend
        n = 0
        for c in root.children:
            if c.kind != 'el':
                continue
            n += 1
            before = src[pos:c.start]
            if before.strip():
                raise SystemExit(f'text between sections in {rel}')
            tpl, defs, values, lists = extract_section(src, c)
            block = c.attrs.get('data-block') or 'content'
            heading = first_heading(src, c)
            label = BLOCK_NAMES.get(block, block)
            if heading and block not in ('pageHero', 'hero', 'profile', 'notFound'):
                label = f'{label}: {heading}'
            sid = f's{n}'
            tpl_id = f'{key}/{sid}'
            templates[tpl_id] = OrderedDict([('label', label), ('block', block), ('html', tpl), ('fields', defs)])
            if lists:
                templates[tpl_id]['lists'] = lists
            sections.append(OrderedDict([('sectionId', sid), ('template', tpl_id), ('before', before), ('hidden', False), ('fields', values)]))
            pos = c.end
        main_tail = src[pos:me]
        page = OrderedDict([
            ('key', key), ('route', url), ('file', rel if rel == '404.html' else rel),
            ('title', page_name(url, mainhtml, title)),
            ('group', 'Legal and practice information' if url is None else group_of(url)),
            ('bodyTag', body_tag), ('navCurrent', nav_current), ('headExtra', head_extra),
            ('schema', OrderedDict([('dentist', 'Dentist' in schema_types), ('faq', 'FAQPage' in schema_types), ('breadcrumb', 'BreadcrumbList' in schema_types)])),
            ('seo', OrderedDict([
                ('metaTitle', title), ('metaDescription', desc), ('ogImage', ''),
                ('canonical', '' if m.group('canon') == canonical_default else m.group('canon')),
                ('robots', m.group('robotsv') or ''), ('noindex', bool(m.group('robotsv'))),
                ('ogImageUrl', m.group('ogi')),
            ])),
            ('lastmod', lastmods.get(url) if url else None),
            ('mainTail', main_tail), ('postOverrides', post_over), ('tail', tail),
            ('sections', sections),
        ])
        if url == '/blog/':
            # the blog's noindex is automatic: on while it has no published post (src/render/site.ts)
            page['seo']['robots'] = ''
            page['seo']['noindex'] = False
        if url is None:
            page['seo']['noindex'] = False
        if page['seo']['ogImageUrl'] != ORIGIN + SETTINGS['seoDefaults']['ogImage']:
            raise SystemExit(f'share image differs in {rel}')
        del page['seo']['ogImageUrl']
        pages.append((page, templates))
    # the footer's own wording is editable from any page
    fstart = post_ref.index('<footer')
    fend = post_ref.index('</footer>') + len('</footer>')
    froot = parse(post_ref, fstart, fend)
    fnode = [c for c in froot.children if c.kind == 'el'][0]
    ftpl, fdefs, fvals, flists = extract_section(post_ref, fnode)
    if flists:
        # the footer's columns are fixed; only their words are editable
        for lid, lst in flists.items():
            ftpl = ftpl.replace('{{#' + lid + '}}', lst['items']['1'] + ''.join(sep + lst['items'][str(k)] for k, sep in enumerate(lst['seps'], 2)))
    # links in the footer menu columns are part of the menu, not the wording
    chrome = OrderedDict([
        ('headTop', '<!DOCTYPE html>\n<html lang="en-AU" class="no-js">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'),
        ('headRest', head_rest),
        ('pre', pre_ref),
        ('postBefore', post_ref[:fstart]),
        ('footer', OrderedDict([('label', 'Footer'), ('html', ftpl), ('fields', fdefs), ('values', fvals)])),
        ('postMid', post_ref[fend:post_ref.index('<script src="/main.js"></script>')]),
        ('postAfter', post_ref[post_ref.index('<script src="/main.js"></script>'):]),
    ])
    write_json(f'{OUT}/chrome.json', chrome)
    write_json(f'{OUT}/site-settings.json', SETTINGS)
    for page, templates in pages:
        write_json(f'{OUT}/pages/{page["key"]}.json', page)
        write_json(f'{OUT}/templates/{page["key"]}.json', templates)
    nf = sum(len(t['fields']) for _p, ts in pages for t in ts.values())
    print(f'{len(pages)} pages, {sum(len(p["sections"]) for p, _t in pages)} sections, {nf} fields, footer {len(fdefs)} fields')


main()
