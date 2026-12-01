'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, mediaFull } from '../lib/api';
import { useToast } from '../ui/Toast';
import { Icons } from '../ui/Icons';
import { TextArea, TextInput } from '../ui/fields';
import { MediaPicker } from '../ui/MediaPicker';
import { RichTextEditor } from './RichTextEditor';
import { SeoPanel } from './SeoPanel';
import { setDirty } from '../ui/dirty';
import { decodeAttr, encodeAttr } from './wording';

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90);

/** At the top of the editor (and in docs/HOW-TO-UPDATE.md). */
export function AhpraReminder() {
  return (
    <div className="d-notice info" style={{ alignItems: 'flex-start' }}>
      <div className="grow">
        <strong>A quick reminder before you write (AHPRA advertising rules)</strong>
        <small>
          {/* qa:allow (the reminder quotes the rules) */}No testimonials or reviews about clinical care. No claims such as &quot;pain-free&quot;, &quot;guaranteed&quot;, &quot;best&quot; or &quot;expert&quot;. Any offer must state the price, what is included and the offer period. When an article
          talks about surgery or another invasive treatment, say that it carries risks and that a second opinion is welcome. Keep articles to general information. Ask GYA if you are unsure.
        </small>
      </div>
    </div>
  );
}

type Doc = {
  id?: number | string; title: string; slug: string; status: 'draft' | 'published'; date: string; author: string; category: string; summary: string;
  image: string; imageMedia?: number | string | null; imageAlt: string; body: string; seoTitle: string; seoDescription: string; noindex: boolean;
};

export function PostEditor({ initial, today, siteUrl, siteName }: { initial: any | null; today: string; siteUrl: string; siteName: string }) {
  const router = useRouter();
  const toast = useToast();
  const isNew = !initial;
  const start: Doc = initial
    ? {
        id: initial.id, title: initial.title || '', slug: initial.slug || '', status: initial.status === 'published' ? 'published' : 'draft', date: initial.date || today, author: initial.author || '',
        category: initial.category || '', summary: initial.summary || '', image: initial.image || '', imageMedia: initial.imageMedia && typeof initial.imageMedia === 'object' ? initial.imageMedia.id : initial.imageMedia ?? null,
        imageAlt: initial.imageAlt || '', body: initial.body || '', seoTitle: initial.seoTitle || '', seoDescription: initial.seoDescription || '', noindex: !!initial.noindex,
      }
    : { title: '', slug: '', status: 'draft', date: today, author: siteName, category: '', summary: '', image: '', imageMedia: null, imageAlt: '', body: '', seoTitle: '', seoDescription: '', noindex: false };
  const [doc, setDoc] = useState<Doc>(start);
  const [saved, setSaved] = useState<Doc>(start);
  const [pick, setPick] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<'article' | 'seo'>('article');
  const dirty = useMemo(() => JSON.stringify(doc) !== JSON.stringify(saved), [doc, saved]);
  const slug = doc.slug || slugify(doc.title || '');
  const url = `${siteUrl}/blog/${slug || 'article'}/`;
  const previewForm = useRef<HTMLFormElement>(null);
  const previewDoc = useRef<HTMLInputElement>(null);
  const Ext = Icons.external;
  const Back = Icons.arrowLeft;

  useEffect(() => {
    setDirty(dirty);
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => () => setDirty(false), []);

  const save = async (status: 'draft' | 'published') => {
    if (!doc.title.trim()) return toast('Please give the article a title.', 'error');
    if (status === 'published' && !doc.summary.trim()) return toast('Please write a short summary before publishing.', 'error');
    if (status === 'published' && (!doc.body || doc.body === '<p></p>')) return toast('The article is empty.', 'error');
    setBusy(status);
    try {
      const body = { ...doc, slug, status };
      const r = isNew && !doc.id ? await api.post('/api/dashboard/posts', body) : await api.patch(`/api/dashboard/posts/${doc.id}`, body);
      const d = r.doc;
      const next: Doc = { ...doc, id: d.id, slug: d.slug, status: d.status, title: d.title, summary: d.summary, author: d.author, category: d.category, imageAlt: d.imageAlt, body: d.body, seoTitle: d.seoTitle || '', seoDescription: d.seoDescription || '' };
      setDoc(next);
      setSaved(next);
      setDirty(false);
      toast(status === 'published' ? 'Article published in the dashboard. Click Publish website on the dashboard to put it on the website.' : 'Draft saved.', 'success');
      if (isNew) router.replace(`/admin/posts/${d.id}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const openPreview = () => {
    if (!previewForm.current || !previewDoc.current) return;
    previewDoc.current.value = JSON.stringify({ ...doc, slug, seo: { metaTitle: doc.seoTitle, metaDescription: doc.seoDescription } });
    previewForm.current.submit();
  };

  return (
    <>
      <div className="d-save-bar">
        <Link href="/admin/posts" className="d-btn ghost sm" onClick={(e) => dirty && !window.confirm('You have unsaved changes. Leave without saving?') && e.preventDefault()}>
          <Back /> Blog Posts
        </Link>
        <strong style={{ fontSize: 17 }}>{doc.title || 'New article'}</strong>
        <span className={`d-badge ${doc.status === 'published' ? 'ok' : ''}`}>{doc.status === 'published' ? 'Published' : 'Draft'}</span>
        <span className={`state ${dirty ? 'dirty' : ''}`}>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
        <div className="d-topbar-spacer" />
        <button className="d-btn sm" type="button" onClick={openPreview}>
          Preview
        </button>
        {doc.status === 'published' && doc.id && (
          <a className="d-btn sm" href={url} target="_blank" rel="noopener">
            <Ext /> View article
          </a>
        )}
      </div>
      <form ref={previewForm} method="post" action="/admin/preview/edit" target="_blank" style={{ display: 'none' }}>
        <input type="hidden" name="kind" value="post" readOnly />
        <input type="hidden" name="mode" value="view" readOnly />
        <input ref={previewDoc} type="hidden" name="doc" defaultValue="" />
      </form>

      <div className="d-tabs">
        <button className={tab === 'article' ? 'active' : ''} onClick={() => setTab('article')}>
          Article
        </button>
        <button className={tab === 'seo' ? 'active' : ''} onClick={() => setTab('seo')}>
          SEO
        </button>
      </div>

      <div className="d-editor">
        <div>
          <AhpraReminder />
          {tab === 'article' ? (
            <div className="d-card">
              <TextInput label="Title" value={doc.title} onChange={(title) => setDoc({ ...doc, title })} />
              <TextInput label="Web address" value={doc.slug} onChange={(s) => setDoc({ ...doc, slug: slugify(s) })} placeholder={slugify(doc.title || '')} help={`The article will be at lynehamdentalcare.com.au/blog/${slug || '...'}/ . Filled in from the title if left empty.`} />
              <div className="d-field">
                <span className="d-label">Article</span>
                <RichTextEditor value={doc.body || ''} onChange={(body) => setDoc({ ...doc, body })} />
              </div>
            </div>
          ) : (
            <div className="d-card">
              <SeoPanel
                value={{ metaTitle: doc.seoTitle, metaDescription: doc.seoDescription, noindex: doc.noindex }}
                onChange={(v) => setDoc({ ...doc, seoTitle: v.metaTitle, seoDescription: v.metaDescription, noindex: !!v.noindex })}
                url={url}
                route={`/blog/${slug}/`}
                siteName={siteName}
                isAdmin={false}
                defaultShare={doc.image || undefined}
              />
              <div className="d-help">Left empty, the title in Google is the article&apos;s title and the description is its summary.</div>
            </div>
          )}
        </div>
        <div className="d-editor-side">
          <div className="d-card">
            <h2>Publish</h2>
            <p className="d-help" style={{ marginTop: 0 }}>{doc.status === 'published' ? 'This article is published. Changes reach the website at the next Publish website.' : 'A draft is only in the dashboard.'}</p>
            <div className="d-actions" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <button className="d-btn primary" onClick={() => save('published')} disabled={busy !== null}>
                {busy === 'published' ? 'Saving...' : doc.status === 'published' ? 'Save changes' : 'Publish article'}
              </button>
              <button className="d-btn" onClick={() => save('draft')} disabled={busy !== null}>
                {busy === 'draft' ? 'Saving...' : doc.status === 'published' ? 'Unpublish (save as a draft)' : 'Save draft'}
              </button>
            </div>
          </div>
          <div className="d-card">
            <h2>Featured photo</h2>
            <div className="d-image">
              <div className="d-image-thumb" style={{ backgroundImage: doc.image ? `url("${decodeAttr(doc.image)}")` : undefined }} />
              <div className="d-image-info">
                <div className="src">{doc.image ? 'Shown at the top of the article and on its card' : 'No photo yet'}</div>
                <div className="d-actions">
                  <button type="button" className="d-btn sm" onClick={() => setPick(true)}>
                    Choose / Upload
                  </button>
                  {doc.image && (
                    <button type="button" className="d-btn sm ghost" onClick={() => setDoc({ ...doc, image: '', imageMedia: null, imageAlt: '' })}>
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
            {doc.image && <TextInput label="Describe the photo" value={decodeAttr(doc.imageAlt)} onChange={(a) => setDoc({ ...doc, imageAlt: encodeAttr(a) })} />}
          </div>
          <div className="d-card">
            <h2>Details</h2>
            <TextInput label="Date" type="date" value={doc.date || ''} onChange={(date) => setDoc({ ...doc, date })} help="Shown on the article." />
            <TextInput label="Author" value={doc.author || ''} onChange={(author) => setDoc({ ...doc, author })} help="A dentist's name, or the practice. Names come from the practice; check the spelling." />
            <TextInput label="Category" value={doc.category || ''} onChange={(category) => setDoc({ ...doc, category })} placeholder="For example: Children's teeth" />
            <TextArea label="Summary" value={doc.summary} onChange={(summary) => setDoc({ ...doc, summary })} rows={3} counter={{ max: 200 }} help="One or two sentences shown on the blog page under the title." />
          </div>
        </div>
      </div>
      {pick && (
        <MediaPicker
          onClose={() => setPick(false)}
          onSelect={(m) => {
            setDoc({ ...doc, image: mediaFull(m), imageMedia: m.id, imageAlt: encodeAttr(m.alt || '') });
            setPick(false);
          }}
        />
      )}
    </>
  );
}
