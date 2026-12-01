'use client';
/**
 * The visual page editor (the SCOFIS layout): the real page in the middle, edited by clicking it, and the
 * Content | SEO | Sections | Settings panel on the right.
 *
 *   kind "page": a page's own sections, plus the footer's words (shared by every page)
 *   kind "site": Header, menu and footer (only the footer's words; the menu is fixed in the design)
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api, mediaFull, mediaSrc } from '../lib/api';
import { useToast } from '../ui/Toast';
import { Icons } from '../ui/Icons';
import { HelpBox, Modal as ModalBox, Switch, TextArea, TextInput } from '../ui/fields';
import { MediaPicker } from '../ui/MediaPicker';
import { SortableList, DragHandle } from '../ui/Sortable';
import { SeoPanel } from './SeoPanel';
import { decode, decodeAttr, editableToRich, encodeAttr, encodeText, preview, richToEditable } from './wording';
import { setDirty } from '../ui/dirty';

export type FieldDef = { type: 'text' | 'rich' | 'href' | 'image'; label: string; group?: string };
export type ListDefs = Record<string, { label: string; items: Record<string, string[]> }>;
export type TemplateDefs = Record<string, { label: string; block: string; fields: Record<string, FieldDef>; outside: string[]; lists: ListDefs }>;
type FieldValue = { value?: string; href?: string; src?: string; alt?: string; srcset?: string; media?: number | string };
type Section = { sectionId: string; template: string; before: string; hidden?: boolean; lists?: Record<string, string[]>; fields: Record<string, FieldValue> };
export type PageDoc = { key: string; route: string | null; title: string; group: string; seo: any; sections: Section[]; lastmod?: string | null; [k: string]: any };
export type HistoryRow = { at: string; by: string; model: string };
type Route = { title: string; route: string };

const TOKEN_HELP = 'Shaded words (the phone number, address, hours, email and so on) come from Site Settings and change everywhere at once.';
const RICH_HELP = (
  <>
    Shortcuts: <code>**bold**</code>, <code>*italic*</code>, <code>[link text](/contact/)</code>. A new line starts a new line on the page.
  </>
);
const NOTES: Record<string, string> = {
  settings: 'Shaded details (phone, email, address, hours, ABN and CDBS ages) come from Site Settings. Change them there and every page updates.',
  menu: 'The menu is part of the design and is the same on every page. Ask GYA to add or move a menu item.',
  posts: 'The article cards come from Blog Posts, newest first. Publishing an article adds its card here.',
};
const splitId = (id: string) => {
  const i = id.lastIndexOf('|');
  return [id.slice(0, i), id.slice(i + 1)] as const;
};
const baseKey = (k: string) => k.split('~')[0];

/** Field keys shown on the page for a section, in page order: outside the lists, then each list's items in order. */
function activeKeys(s: Section, def: TemplateDefs[string] | undefined): string[] {
  if (!def) return [];
  const out = [...def.outside];
  for (const [lid, list] of Object.entries(def.lists || {})) {
    const order = s.lists?.[lid] || Object.keys(list.items);
    for (const id of order) {
      const [orig, copy] = id.split('~');
      for (const f of list.items[orig] || []) out.push(copy ? `${f}~${copy}` : f);
    }
  }
  const pos = (k: string) => Number(baseKey(k).slice(1));
  return out.sort((a, b) => pos(a) - pos(b) || a.localeCompare(b));
}

/** Links: a page on this site (with the trailing slash) or a full https:// address. */
function LinkInput({ label, value, onChange, routes }: { label: string; value: string; onChange: (v: string) => void; routes: Route[] }) {
  const id = useRef(`l${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <div className="d-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="d-input" list={`${id}-pages`} value={decodeAttr(value)} onChange={(e) => onChange(encodeAttr(e.target.value).replace(/&quot;/g, '%22'))} />
      <datalist id={`${id}-pages`}>
        {routes.map((r) => (
          <option key={r.route} value={r.route}>
            {r.title}
          </option>
        ))}
      </datalist>
      <div className="d-help">A page on this website, for example /contact/ (start typing to pick one), or a full https:// address.</div>
    </div>
  );
}

function ImageSlot({ label, value, original, onChange }: { label: string; value: FieldValue; original?: FieldValue; onChange: (v: FieldValue) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="d-field">
      <span className="d-label">{label}</span>
      <div className="d-image">
        <div className="d-image-thumb" style={{ backgroundImage: value.src ? `url("${decodeAttr(value.src)}")` : undefined }} aria-hidden="true" />
        <div className="d-image-info">
          <div className="src">{value.src?.startsWith('/images/') ? 'Photo built into the website' : 'Photo from the Media Library'}</div>
          <div className="d-actions" style={{ marginBottom: 10 }}>
            <button type="button" className="d-btn sm" onClick={() => setOpen(true)}>
              Choose from library / Upload
            </button>
            {original?.src && value.src !== original.src && (
              <button type="button" className="d-btn sm ghost" onClick={() => onChange({ ...original })}>
                Put back the original photo
              </button>
            )}
          </div>
          {value.alt !== undefined && (
            <TextInput label="Describe the photo" value={decodeAttr(value.alt || '')} onChange={(alt) => onChange({ ...value, alt: encodeAttr(alt) })} help="What is in the photo, in a few words. Read out by screen readers and used by Google." />
          )}
        </div>
      </div>
      {open && (
        <MediaPicker
          onClose={() => setOpen(false)}
          onSelect={(m) => {
            onChange({ ...value, src: encodeAttr(mediaFull(m) || mediaSrc(m)), media: m.id, alt: value.alt === undefined ? undefined : encodeAttr(m.alt || decodeAttr(value.alt || '')) });
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function FieldEditor({ def, value, original, onChange, routes }: { def: FieldDef; value: FieldValue; original?: FieldValue; onChange: (v: FieldValue) => void; routes: Route[] }) {
  switch (def.type) {
    case 'text': {
      const shown = decode(value.value || '');
      const long = shown.length > 70 || /Paragraph|Answer|Introduction/.test(def.label);
      return long ? (
        <TextArea label={def.label} value={shown} rows={Math.min(8, Math.max(2, Math.ceil(shown.length / 60)))} onChange={(x) => onChange({ ...value, value: encodeText(x.replace(/\s*\n\s*/g, ' ')) })} help={shown.includes('{{site:') ? TOKEN_HELP : undefined} />
      ) : (
        <TextInput label={def.label} value={shown} onChange={(x) => onChange({ ...value, value: encodeText(x) })} help={shown.includes('{{site:') ? TOKEN_HELP : undefined} />
      );
    }
    case 'rich': {
      const raw = value.value || '';
      if (/<svg|<span|data-/.test(raw)) {
        // wording with an icon or a special link inside: edited on the page itself, where the icon stays put
        return (
          <div className="d-field">
            <span className="d-label">{def.label}</span>
            <div className="d-help">{preview(raw, 200)}</div>
            <div className="d-help">This wording has an icon in it. Click it on the page to change the words.</div>
          </div>
        );
      }
      const shown = richToEditable(raw);
      const bold = /<b>/.test(raw) && !/<strong>/.test(raw) ? 'b' : 'strong';
      return <TextArea label={def.label} value={shown} rows={Math.min(10, Math.max(2, Math.ceil(shown.length / 60)))} onChange={(x) => onChange({ ...value, value: editableToRich(x, bold) })} help={RICH_HELP} />;
    }
    case 'href':
      return <LinkInput label={def.label.replace(/^(Button|Link): /, 'Where it goes: ')} value={value.href || ''} onChange={(href) => onChange({ ...value, href })} routes={routes} />;
    case 'image':
      return <ImageSlot label={def.label} value={value} original={original} onChange={onChange} />;
  }
}

/** Wording edited on the page (contenteditable HTML) to the stored HTML: the inline markup the wording already uses. */
function cleanRich(html: string): string {
  const box = document.createElement('div');
  box.innerHTML = html;
  const walk = (node: Node): string => {
    let out = '';
    node.childNodes.forEach((n, i) => {
      if (n.nodeType === 3) {
        out += encodeText(n.textContent || '').replace(/ /g, '&nbsp;');
        return;
      }
      if (n.nodeType !== 1) return;
      const el = n as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'svg') {
        out += el.outerHTML.replace(/<path([^>]*)><\/path>/g, '<path$1/>');
        return;
      }
      const inner = walk(el);
      if (tag === 'br') out += '<br>';
      else if (tag === 'wbr') out += '<wbr>';
      else if (['strong', 'b', 'em', 'i', 'small', 'sup'].includes(tag)) out += inner ? `<${tag}>${inner}</${tag}>` : '';
      else if (tag === 'span' && el.className && !el.hasAttribute('data-edit-wrap')) out += `<span class="${encodeAttr(el.className)}">${inner}</span>`;
      else if (tag === 'a') {
        const attrs = ['href', 'class', 'target', 'rel']
          .filter((a) => el.hasAttribute(a))
          .map((a) => ` ${a}="${encodeAttr(el.getAttribute(a) || '')}"`)
          .join('');
        const flags = ['data-book', 'data-zavy-link'].filter((a) => el.hasAttribute(a)).map((a) => ` ${a}`).join('');
        out += `<a${attrs}${flags}>${inner}</a>`;
      } else if (tag === 'div' || tag === 'p') out += (i > 0 && out && !out.endsWith('<br>') ? '<br>' : '') + inner;
      else out += inner;
    });
    return out;
  };
  return walk(box).replace(/(<br>)+$/, '');
}

type Modal = { kind: 'image'; id: string } | { kind: 'field'; id: string } | null;
type Selected = { id: string | null; link: string | null } | null;

export function PageEditor({
  kind, initial, footer: footerInit, footerDefs, defs, originals, siteUrl, siteName, isAdmin, routes, history,
}: {
  kind: 'page' | 'site';
  initial: PageDoc;
  footer: Record<string, FieldValue>;
  footerDefs: Record<string, FieldDef>;
  defs: TemplateDefs;
  originals: Record<string, FieldValue>;
  siteUrl: string;
  siteName: string;
  isAdmin: boolean;
  routes: Route[];
  history: HistoryRow[];
}) {
  const toast = useToast();
  const isSite = kind === 'site';
  const [doc, setDoc] = useState<PageDoc>(initial);
  const [saved, setSaved] = useState<PageDoc>(initial);
  const [foot, setFoot] = useState<Record<string, FieldValue>>(footerInit);
  const [savedFoot, setSavedFoot] = useState<Record<string, FieldValue>>(footerInit);
  const [hist, setHist] = useState<HistoryRow[]>(history);
  const [tab, setTab] = useState<'content' | 'sections' | 'seo' | 'settings'>('content');
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [modal, setModal] = useState<Modal>(null);
  const [sel, setSel] = useState<Selected>(null);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [slow, setSlow] = useState(false);
  const [size, setSize] = useState({ w: 1000, h: 700 });
  const dirty = useMemo(() => JSON.stringify(doc) !== JSON.stringify(saved) || JSON.stringify(foot) !== JSON.stringify(savedFoot), [doc, saved, foot, savedFoot]);
  const previewForm = useRef<HTMLFormElement>(null);
  const previewDoc = useRef<HTMLInputElement>(null);
  const previewFoot = useRef<HTMLInputElement>(null);
  const canvasForm = useRef<HTMLFormElement>(null);
  const canvasDoc = useRef<HTMLInputElement>(null);
  const canvasFoot = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const canvasBox = useRef<HTMLDivElement>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  const footRef = useRef(foot);
  footRef.current = foot;
  const scrollY = useRef(0);

  useEffect(() => {
    if (window.location.hash === '#seo' && !isSite) setTab('seo');
    if (window.location.hash === '#sections') setTab('sections');
  }, [isSite]);
  useEffect(() => {
    setDirty(dirty);
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => () => setDirty(false), []);

  // ---------------------------------------------------------------- the canvas
  const loadCanvas = useCallback(() => {
    if (!canvasForm.current || !canvasDoc.current || !canvasFoot.current) return;
    canvasDoc.current.value = JSON.stringify(docRef.current);
    canvasFoot.current.value = JSON.stringify(footRef.current);
    setLoading(true);
    canvasForm.current.submit();
  }, []);
  useEffect(() => {
    loadCanvas();
  }, [loadCanvas]);
  useEffect(() => {
    if (!reloadTick) return;
    const t = setTimeout(loadCanvas, 500);
    return () => clearTimeout(t);
  }, [reloadTick, loadCanvas]);
  const reload = () => setReloadTick((n) => n + 1);
  useEffect(() => {
    if (!loading) return setSlow(false);
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, [loading]);
  useEffect(() => {
    const el = canvasBox.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const tell = (msg: Record<string, unknown>) => frame.current?.contentWindow?.postMessage({ source: 'ldc-admin', ...msg }, window.location.origin);

  const sections: Section[] = doc.sections || [];
  const fieldOf = (id: string): { def?: FieldDef; value: FieldValue; label: string; original?: FieldValue } => {
    const [sid, key] = splitId(id);
    if (sid === 'footer') return { def: footerDefs[key], value: footRef.current[key] || {}, label: `Footer: ${footerDefs[key]?.label || key}`, original: originals[id] };
    const s = (docRef.current.sections || []).find((x) => x.sectionId === sid);
    const d = s ? defs[s.template] : undefined;
    const f = d?.fields?.[baseKey(key)];
    return { def: f, value: s?.fields?.[key] || s?.fields?.[baseKey(key)] || {}, label: d ? `${d.label}: ${f?.label || key}` : key, original: originals[id] || originals[`${sid}|${baseKey(key)}`] };
  };
  const setField = useCallback((id: string, patch: FieldValue | ((v: FieldValue) => FieldValue)) => {
    const [sid, key] = splitId(id);
    if (sid === 'footer') {
      setFoot((f) => {
        const cur = f[key] || {};
        return { ...f, [key]: typeof patch === 'function' ? patch(cur) : { ...cur, ...patch } };
      });
      return;
    }
    setDoc((d) => ({
      ...d,
      sections: (d.sections || []).map((s) => {
        if (s.sectionId !== sid) return s;
        const cur = s.fields?.[key] || {};
        const next = typeof patch === 'function' ? patch(cur) : { ...cur, ...patch };
        return { ...s, fields: { ...s.fields, [key]: next } };
      }),
    }));
  }, []);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow || e.data?.source !== 'ldc-edit') return;
      const m = e.data;
      if (m.type === 'ready') {
        setLoading(false);
        tell({ type: 'start', y: scrollY.current });
      } else if (m.type === 'scroll') scrollY.current = m.y;
      else if (m.type === 'text') {
        const { def } = fieldOf(m.id);
        if (!def) return;
        const value = def.type === 'rich' ? cleanRich(m.html) : encodeText(String(m.text || '').replace(/\s+/g, ' ')).replace(/ /g, '&nbsp;');
        setField(m.id, { value });
      } else if (m.type === 'focus') {
        setSel({ id: m.id, link: m.link });
        setTab('content');
      } else if (m.type === 'pick-image') {
        setSel({ id: m.id, link: null });
        setModal({ kind: 'image', id: m.id });
      } else if (m.type === 'edit-field') setModal({ kind: 'field', id: m.id });
      else if (m.type === 'note') toast(NOTES[m.note] || 'This part is edited in another part of the dashboard.', 'info');
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setSections = useCallback((next: Section[]) => {
    setDoc((d) => ({ ...d, sections: next }));
    reload();
  }, []);
  const setSection = (s: Section) => setSections((docRef.current.sections || []).map((x) => (x.sectionId === s.sectionId ? s : x)));

  const save = async () => {
    setBusy(true);
    try {
      const r = await api.patch<{ page: PageDoc | null; footer: Record<string, FieldValue> | null }>(`/api/dashboard/pages/${isSite ? 'site' : doc.key}`, {
        page: isSite ? undefined : doc,
        footer: JSON.stringify(foot) !== JSON.stringify(savedFoot) ? foot : undefined,
      });
      if (r.page) {
        if (JSON.stringify(r.page) !== JSON.stringify(saved)) setHist((h) => [{ at: new Date().toISOString(), by: 'you', model: JSON.stringify(saved) }, ...h].slice(0, 20));
        setDoc(r.page);
        setSaved(r.page);
      }
      if (r.footer) {
        setFoot(r.footer);
        setSavedFoot(r.footer);
      } else setSavedFoot(foot);
      toast('Saved. Click Publish website on the dashboard when you want it live.', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const openPreview = () => {
    if (!previewForm.current || !previewDoc.current || !previewFoot.current) return;
    previewDoc.current.value = JSON.stringify(doc);
    previewFoot.current.value = JSON.stringify(foot);
    previewForm.current.submit();
  };

  // Everything editable on the page as shown (hidden sections and removed cards are left out).
  const visible = isSite ? [] : sections.filter((s) => !s.hidden && defs[s.template]);
  const images = visible.flatMap((s) =>
    activeKeys(s, defs[s.template])
      .filter((k) => defs[s.template].fields[baseKey(k)]?.type === 'image')
      .map((k) => ({ id: `${s.sectionId}|${k}`, label: defs[s.template].fields[baseKey(k)].label, value: s.fields?.[k] || {} })),
  );

  // Scale the page to fit: desktop is drawn 1280 wide, mobile 390 wide.
  const logicalW = device === 'mobile' ? 390 : 1280;
  const pad = 48;
  const scale = Math.min(1, (size.w - pad) / logicalW);
  const stageW = Math.round(logicalW * scale);
  const stageH = Math.max(300, size.h - pad);
  const frameH = Math.round(stageH / scale);

  const Ext = Icons.external;
  const Back = Icons.arrowLeft;
  const Desk = Icons.desktop;
  const Mob = Icons.mobile;
  const pageUrl = `${siteUrl}${doc.route || '/'}`;
  const modalField = modal?.kind === 'field' ? fieldOf(modal.id) : null;
  const selField = sel?.id ? fieldOf(sel.id) : null;
  const selLink = sel?.link ? fieldOf(sel.link) : null;
  const leave = (e: React.MouseEvent) => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) e.preventDefault();
  };

  return (
    <div className="v-editor">
      <div className="v-bar">
        <Link href="/admin/pages" className="d-btn ghost sm v-pill" onClick={leave}>
          <Back /> Pages
        </Link>
        <span className="v-title" title={isSite ? 'Header, menu and footer' : doc.title}>
          {isSite ? 'Header, menu and footer' : doc.title}
        </span>
        <div className="d-topbar-spacer" />
        <div className="v-device" role="group" aria-label="Show the page as">
          <button type="button" className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')} aria-pressed={device === 'desktop'}>
            <Desk width={15} height={15} /> Desktop
          </button>
          <button type="button" className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')} aria-pressed={device === 'mobile'}>
            <Mob width={15} height={15} /> Mobile
          </button>
        </div>
        <span className={`v-state ${dirty ? 'dirty' : ''}`}>
          <span className="dot" />
          {dirty ? 'Unsaved changes' : 'All changes saved'}
        </span>
        <button type="button" className="d-btn sm v-pill" onClick={openPreview} title="Opens this page with your changes, saved or not, in a new tab.">
          Preview
        </button>
        {doc.route && (
          <a className="d-btn sm v-pill" href={isSite ? siteUrl + '/' : pageUrl} target="_blank" rel="noopener" title="The page as it is on the website now. Saved changes appear after Publish website.">
            <Ext /> View
          </a>
        )}
        <button className="d-btn primary" onClick={save} disabled={busy || !dirty}>
          {busy ? 'Saving...' : 'Save changes'}
        </button>
      </div>
      <form ref={previewForm} method="post" action="/admin/preview/edit" target="_blank" style={{ display: 'none' }}>
        <input type="hidden" name="kind" value={isSite ? 'site' : 'page'} readOnly />
        <input type="hidden" name="mode" value="view" readOnly />
        <input ref={previewDoc} type="hidden" name="doc" defaultValue="" />
        <input ref={previewFoot} type="hidden" name="footer" defaultValue="" />
      </form>
      <form ref={canvasForm} method="post" action="/admin/preview/edit" target="ldc-canvas" style={{ display: 'none' }}>
        <input type="hidden" name="kind" value={isSite ? 'site' : 'page'} readOnly />
        <input type="hidden" name="mode" value="edit" readOnly />
        <input ref={canvasDoc} type="hidden" name="doc" defaultValue="" />
        <input ref={canvasFoot} type="hidden" name="footer" defaultValue="" />
      </form>

      <div className="v-body">
        <div className="v-canvas" ref={canvasBox}>
          {loading && <div className="v-updating">{slow ? 'Still loading. The first open after a quiet spell takes a little longer...' : 'Loading the page...'}</div>}
          <div className={`v-stage ${device === 'mobile' ? 'mobile' : ''}`} style={{ width: stageW, height: stageH }}>
            <iframe
              ref={frame}
              name="ldc-canvas"
              title={`${isSite ? 'Header, menu and footer' : doc.title}: editable page`}
              style={{ width: logicalW, height: frameH, transform: `scale(${scale})`, transformOrigin: '0 0' }}
              onLoad={() => setLoading(false)}
            />
          </div>
        </div>

        <aside className="v-panel">
          <div className="v-tabs" style={{ gridTemplateColumns: `repeat(${isSite ? 3 : 4}, 1fr)` }}>
            <button className={tab === 'content' ? 'active' : ''} onClick={() => setTab('content')}>
              Content
            </button>
            {!isSite && (
              <button className={tab === 'seo' ? 'active' : ''} onClick={() => setTab('seo')}>
                SEO
              </button>
            )}
            <button className={tab === 'sections' ? 'active' : ''} onClick={() => setTab('sections')}>
              Sections
            </button>
            <button className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>
              Settings
            </button>
          </div>

          <div className="v-panel-body">
            {tab === 'content' && (
              <>
                <div className="v-hint">
                  <div>
                    <span>
                      <b>Click any text on the page</b> to edit it in place. <b>Click any photo</b> to replace it. <b>Click a button or link</b>, then <b>Change link</b>, to change where it goes. Press <b>Save changes</b> when you are done, then Publish website.
                    </span>
                  </div>
                </div>
                {isSite && <HelpBox>The header, menu and footer are on every page. The footer&apos;s words can be changed here (or on any page); the menu is part of the design, so ask GYA to change it.</HelpBox>}

                {(selField?.def || selLink?.def) && (
                  <div className="d-card v-selected">
                    <div className="v-sec-group" style={{ marginTop: 0 }}>Selected</div>
                    {selField?.def && (
                      <>
                        <strong>{selField.label}</strong>
                        <div className="d-help">{selField.def.type === 'image' ? 'Use Replace below, or click the photo on the page.' : 'Type on the page. Press Esc when you are done. The font, size and colour stay as designed.'}</div>
                        {(selField.value.value || '').includes('{{site:') && <div className="d-help">{TOKEN_HELP}</div>}
                      </>
                    )}
                    {selLink?.def && sel?.link && (
                      <div style={{ marginTop: 10 }}>
                        <LinkInput
                          label="This button or link goes to"
                          value={selLink.value.href || ''}
                          routes={routes}
                          onChange={(href) => {
                            setField(sel.link as string, { href });
                            tell({ type: 'set-href', id: sel.link, href: decodeAttr(href) });
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}

                {!isSite && (
                  <>
                    <div className="v-sec-group">Photos on this page ({images.length})</div>
                    {!images.length && <div className="d-help">No photos on this page.</div>}
                    {images.map((im) => (
                      <div key={im.id} className="v-img-row">
                        <button type="button" className="v-img-thumb" style={{ backgroundImage: im.value.src ? `url("${decodeAttr(im.value.src)}")` : undefined }} onClick={() => tell({ type: 'scroll-to', id: im.id, block: 'center' })} title="Show on the page" aria-label={`Show ${im.label} on the page`} />
                        <input
                          className="d-input"
                          value={decodeAttr(im.value.alt || '')}
                          placeholder="Describe the photo"
                          aria-label="Describe the photo"
                          onChange={(e) => {
                            setField(im.id, { alt: encodeAttr(e.target.value) });
                            tell({ type: 'set-image', id: im.id, src: decodeAttr(im.value.src || ''), alt: e.target.value });
                          }}
                        />
                        <button type="button" className="d-btn sm" onClick={() => setModal({ kind: 'image', id: im.id })}>
                          Replace
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </>
            )}

            {tab === 'sections' && (
              <>
                <HelpBox>
                  {isSite
                    ? "The footer's wording, as a form. The links in the footer follow the menu."
                    : 'The sections in the order they appear. Drag the handle to move one; the switch hides a section without deleting it. Click a section to jump to it and see all its wording, links and photos as a form, including its cards and questions, which you can add, copy, move and remove.'}
                </HelpBox>
                {isSite ? (
                  <div className="d-section open">
                    <div className="d-section-body">
                      {Object.entries(footerDefs)
                        .filter(([, f]) => f.type !== 'href')
                        .map(([k, f]) => (
                          <FieldEditor key={k} def={f} value={foot[k] || {}} routes={routes} onChange={(v) => { setFoot({ ...foot, [k]: v }); reload(); }} />
                        ))}
                    </div>
                  </div>
                ) : (
                  <>
                    {sections[0] && (
                      <SectionRow num={1} section={sections[0]} def={defs[sections[0].template]} originals={originals} open={open === sections[0].sectionId} onToggle={() => { setOpen(open === sections[0].sectionId ? null : sections[0].sectionId); tell({ type: 'scroll-to', id: sections[0].sectionId }); }} onChange={setSection} onShow={(id) => tell({ type: 'scroll-to', id, block: 'center' })} draggable={false} routes={routes} />
                    )}
                    <SortableList items={sections.slice(1)} getId={(s) => s.sectionId} onReorder={(rest) => setSections([sections[0], ...rest])}>
                      {(s, i) => (
                        <SectionRow num={i + 2} section={s} def={defs[s.template]} originals={originals} open={open === s.sectionId} onToggle={() => { setOpen(open === s.sectionId ? null : s.sectionId); tell({ type: 'scroll-to', id: s.sectionId }); }} onChange={setSection} onShow={(id) => tell({ type: 'scroll-to', id, block: 'center' })} draggable routes={routes} />
                      )}
                    </SortableList>
                  </>
                )}
              </>
            )}

            {tab === 'seo' && !isSite && (
              <SeoPanel
                value={doc.seo}
                onChange={(seo) => setDoc({ ...doc, seo })}
                url={pageUrl}
                route={doc.route || '/'}
                siteName={siteName}
                isAdmin={isAdmin}
                lockedNoindex={!!doc.seo?.robots}
              />
            )}

            {tab === 'settings' && (
              <>
                {!isSite && <TextInput label="Page name (in the dashboard)" value={doc.title || ''} onChange={(title) => setDoc({ ...doc, title })} help="How the page is listed under Pages. The heading on the page itself is edited on the page." />}
                {!isSite && <TextInput label="Web address" value={doc.route ? pageUrl : 'Shown for any address that does not exist (404)'} onChange={() => undefined} readOnly help="Fixed, so Google keeps the page's ranking. GYA can change it, with a redirect from the old address." />}
                {!isSite && doc.lastmod && <div className="d-help" style={{ marginBottom: 14 }}>Last changed {doc.lastmod.split('-').reverse().join('/')} (the date Google is given in the sitemap).</div>}
                {!isSite && (
                  <div className="d-field">
                    <span className="d-label">Earlier versions of this page</span>
                    {!hist.length && <div className="d-help">None yet. Every time the page is saved, the version before is kept here (the last 20).</div>}
                    {hist.map((h, i) => (
                      <div key={i} className="v-link-row" style={{ alignItems: 'center' }}>
                        <span className="muted" style={{ flex: 1 }}>
                          {new Date(h.at).toLocaleString('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
                          <br />
                          <small>replaced by {h.by}</small>
                        </span>
                        <button
                          type="button"
                          className="d-btn sm"
                          onClick={() => {
                            if (!window.confirm('Put this earlier version back in the editor? You can look it over, then Save changes to keep it.')) return;
                            try {
                              const m = JSON.parse(h.model) as PageDoc;
                              setDoc({ ...m });
                              reload();
                              toast('The earlier version is in the editor. Save changes to keep it.', 'info');
                            } catch {
                              toast('That version could not be read.', 'error');
                            }
                          }}
                        >
                          Put this version back
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {isSite && <HelpBox>The header and footer have no settings of their own. Practice details shown in them (phone, email, address, hours, ABN) are changed in Site Settings.</HelpBox>}
              </>
            )}
          </div>
        </aside>
      </div>

      {modal?.kind === 'image' && (
        <MediaPicker
          onClose={() => setModal(null)}
          onSelect={(m) => {
            const id = modal.id;
            const cur = fieldOf(id).value;
            const src = mediaFull(m) || mediaSrc(m);
            const alt = cur.alt === undefined ? undefined : encodeAttr(m.alt || decodeAttr(cur.alt || ''));
            setField(id, (v) => ({ ...v, src: encodeAttr(src), media: m.id, alt }));
            tell({ type: 'set-image', id, src, alt: alt === undefined ? null : decodeAttr(alt) });
            setModal(null);
          }}
          footer={
            (() => {
              const f = fieldOf(modal.id);
              return f.original?.src && f.value.src !== f.original.src ? (
                <button
                  type="button"
                  className="d-btn ghost"
                  onClick={() => {
                    const o = f.original as FieldValue;
                    setField(modal.id, () => ({ ...o }));
                    tell({ type: 'set-image', id: modal.id, src: decodeAttr(o.src || ''), alt: o.alt === undefined ? null : decodeAttr(o.alt) });
                    setModal(null);
                  }}
                >
                  Put back the original photo
                </button>
              ) : null;
            })()
          }
        />
      )}
      {modal?.kind === 'field' && modalField?.def && (
        <ModalBox title={modalField.label} onClose={() => setModal(null)}>
          <FieldEditor
            def={modalField.def}
            value={modalField.value}
            original={modalField.original}
            routes={routes}
            onChange={(v) => {
              setField(modal.id, v);
              reload();
            }}
          />
          <div className="d-actions" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="d-btn primary sm" onClick={() => setModal(null)}>
              Done
            </button>
          </div>
        </ModalBox>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Sections tab
function SectionRow({
  num, section, def, originals, open, onToggle, onChange, onShow, draggable, routes,
}: {
  num: number; section: Section; def: TemplateDefs[string]; originals: Record<string, FieldValue>; open: boolean; onToggle: () => void;
  onChange: (s: Section) => void; onShow: (id: string) => void; draggable: boolean; routes: Route[];
}) {
  const Chev = Icons.chevron;
  const keys = activeKeys(section, def);
  const first = keys.find((k) => ['text', 'rich'].includes(def?.fields[baseKey(k)]?.type));
  const peek = first ? preview(section.fields?.[first]?.value || '') : '';
  const field = (k: string) => (
    <FieldEditor
      key={k}
      def={def.fields[baseKey(k)]}
      value={section.fields?.[k] || {}}
      original={originals[`${section.sectionId}|${baseKey(k)}`]}
      routes={routes}
      onChange={(v) => onChange({ ...section, fields: { ...section.fields, [k]: v } })}
    />
  );
  return (
    <div className={`d-section ${open ? 'open' : ''} ${section.hidden ? 'is-hidden' : ''}`}>
      <div className="d-section-head" onClick={onToggle} role="button" aria-expanded={open} tabIndex={0} onKeyDown={(e) => e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onToggle())}>
        {draggable ? <DragHandle /> : <span className="d-handle disabled" title="The page header stays at the top" />}
        <span className="num">{num}</span>
        <span className="label">
          {def?.label || section.template}
          {section.hidden ? <small>Hidden from the page</small> : peek && <small>{peek}</small>}
        </span>
        {draggable ? (
          <span onClick={(e) => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <span className="muted">{section.hidden ? 'Hidden' : 'Shown'}</span>
            <Switch on={!section.hidden} onChange={(on) => onChange({ ...section, hidden: !on })} label={`Show the section "${def?.label}" on the page`} />
          </span>
        ) : null}
        <Chev className="chev" width={18} height={18} />
      </div>
      {open && def && (
        <div className="d-section-body">
          {def.block === 'articleFeed' && (
            <div className="d-notice info" style={{ marginBottom: 12 }}>
              <div className="grow">
                <strong>The article cards are added automatically.</strong>
                <small>
                  Every published article in <Link href="/admin/posts">Blog Posts</Link> appears here, newest first. Until the first one is published, the box below shows instead.
                </small>
              </div>
            </div>
          )}
          {def.outside.map(field)}
          {Object.entries(def.lists || {}).map(([lid, list]) => (
            <ListEditor key={lid} lid={lid} list={list} section={section} def={def} onChange={onChange} onShow={onShow} field={field} />
          ))}
          {!keys.length && <div className="d-help">This section has no wording of its own.</div>}
        </div>
      )}
    </div>
  );
}

/** Repeated cards, questions or rows: add (a copy of the last), copy, move and remove. */
function ListEditor({
  lid, list, section, def, onChange, onShow, field,
}: {
  lid: string; list: ListDefs[string]; section: Section; def: TemplateDefs[string]; onChange: (s: Section) => void; onShow: (id: string) => void; field: (k: string) => React.ReactNode;
}) {
  const [openItem, setOpenItem] = useState<string | null>(null);
  const order = section.lists?.[lid] || Object.keys(list.items);
  const Trash = Icons.trash;
  const Plus = Icons.plus;
  const keysOf = (id: string) => {
    const [orig, copy] = id.split('~');
    return (list.items[orig] || []).map((f) => (copy ? `${f}~${copy}` : f));
  };
  const titleOf = (id: string) => {
    const k = keysOf(id).find((x) => ['text', 'rich'].includes(def.fields[baseKey(x)]?.type));
    return (k && preview(section.fields?.[k]?.value || section.fields?.[baseKey(k)]?.value || '', 60)) || `${list.label} ${order.indexOf(id) + 1}`;
  };
  const setOrder = (next: string[]) => onChange({ ...section, lists: { ...(section.lists || {}), [lid]: next } });
  const copy = (id: string) => {
    const orig = id.split('~')[0];
    let n = 1;
    const used = new Set(order);
    while (used.has(`${orig}~${n}`) || Object.keys(section.fields).some((k) => k.endsWith(`~${n}`) && list.items[orig]?.includes(baseKey(k)))) n++;
    const fresh = `${orig}~${n}`;
    const fields = { ...section.fields };
    keysOf(id).forEach((k, i) => {
      fields[`${list.items[orig][i]}~${n}`] = { ...(section.fields[k] || section.fields[baseKey(k)] || {}) };
    });
    const at = order.indexOf(id);
    onChange({ ...section, fields, lists: { ...(section.lists || {}), [lid]: [...order.slice(0, at + 1), fresh, ...order.slice(at + 1)] } });
    setOpenItem(fresh);
  };
  return (
    <div className="d-field" style={{ marginTop: 14 }}>
      <span className="d-label">
        {list.label === 'Question' ? 'Questions' : list.label === 'Point' ? 'Points' : list.label === 'Row' ? 'Rows' : 'Cards'} ({order.length})
      </span>
      <SortableList items={order.map((id) => ({ id }))} getId={(x) => x.id} onReorder={(next) => setOrder(next.map((x) => x.id))}>
        {({ id }) => (
          <div className={`d-list-item ${openItem === id ? 'open' : ''}`} style={{ display: 'block' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <DragHandle />
              <button type="button" className="linklike" style={{ flex: 1, textAlign: 'left' }} onClick={() => { setOpenItem(openItem === id ? null : id); onShow(`${section.sectionId}|${lid}|${id}`); }}>
                {titleOf(id)}
              </button>
              <button type="button" className="d-btn ghost sm" onClick={() => copy(id)} title={`Copy this ${list.label.toLowerCase()}`}>
                Copy
              </button>
              <button
                type="button"
                className="d-btn ghost icon"
                aria-label={`Remove this ${list.label.toLowerCase()}`}
                title={`Remove this ${list.label.toLowerCase()}`}
                disabled={order.length <= 1}
                onClick={() => window.confirm(`Remove "${titleOf(id)}" from the page?`) && setOrder(order.filter((x) => x !== id))}
              >
                <Trash />
              </button>
            </div>
            {openItem === id && <div style={{ padding: '10px 0 4px 30px' }}>{keysOf(id).map(field)}</div>}
          </div>
        )}
      </SortableList>
      <button type="button" className="d-add" onClick={() => copy(order[order.length - 1])}>
        <Plus width={14} height={14} /> Add {list.label.toLowerCase()} (a copy of the last one, to change)
      </button>
      {Object.keys(list.items).some((id) => !order.includes(id)) && (
        <button type="button" className="d-btn ghost sm" style={{ marginLeft: 8 }} onClick={() => setOrder([...order, ...Object.keys(list.items).filter((id) => !order.includes(id))])}>
          Bring back removed {list.label.toLowerCase()}s
        </button>
      )}
    </div>
  );
}
