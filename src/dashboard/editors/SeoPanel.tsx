'use client';
import React, { useMemo, useState } from 'react';
import { MediaPicker } from '../ui/MediaPicker';
import { Check, TextArea, TextInput } from '../ui/fields';
import { mediaFull } from '../lib/api';

export type SeoValue = { metaTitle: string; metaDescription: string; ogImage?: string; ogImageMedia?: number | string | null; canonical?: string; robots?: string; noindex?: boolean };

/** Good, Short, Too long or Missing, as the SEO screen shows them. */
export function verdict(n: number, low: number, high: number): { label: string; cls: string } {
  if (!n) return { label: 'Missing', cls: 'danger' };
  if (n > high) return { label: 'Too long', cls: 'danger' };
  if (n < low) return { label: 'Short', cls: 'warn' };
  return { label: 'Good', cls: 'ok' };
}
export const TITLE_RANGE = [50, 60] as const;
export const DESC_RANGE = [140, 160] as const;

const shown = (s: string) => s.replace(/\{\{site:phone\}\}/g, '02 6249 1785').replace(/\{\{site:[a-zA-Z]+\}\}/g, '...');

/**
 * Search settings for one page or article, with counts and a Google-style preview. The Google preview always shows
 * the live domain; the share image is a library photo or the site's default.
 */
export function SeoPanel({ value, onChange, url, route, siteName, isAdmin, lockedNoindex = false, defaultShare = '/images/og-lyneham-dental-care.jpg' }: { value: SeoValue; onChange: (v: SeoValue) => void; url: string; route: string; siteName: string; isAdmin: boolean; lockedNoindex?: boolean; defaultShare?: string }) {
  const [pick, setPick] = useState(false);
  const title = shown(value.metaTitle || '');
  const desc = shown(value.metaDescription || '');
  const tv = verdict(title.length, TITLE_RANGE[0], TITLE_RANGE[1]);
  const dv = verdict(desc.length, DESC_RANGE[0], DESC_RANGE[1]);
  const path = useMemo(() => route.replace(/\/$/, '').split('/').filter(Boolean).join(' › '), [route]);
  const share = value.ogImage || defaultShare;
  return (
    <div>
      <div className="d-field">
        <span className="d-label">How it may look in Google</span>
        <div className="d-snippet" aria-hidden="true">
          <div className="url">
            <span className="fav" style={{ backgroundImage: 'url(/favicon.png)' }} />
            <span>
              {siteName}
              <br />
              <span className="path">
                lynehamdentalcare.com.au{path ? ` › ${path}` : ''}
              </span>
            </span>
          </div>
          <div className="title">{title || 'Page title'}</div>
          <div className="desc">{desc ? (desc.length > 160 ? desc.slice(0, 157) + '...' : desc) : 'The description appears here.'}</div>
        </div>
      </div>
      <TextInput
        label="Title in Google"
        value={value.metaTitle || ''}
        onChange={(metaTitle) => onChange({ ...value, metaTitle })}
        counter={{ ideal: TITLE_RANGE[0], max: TITLE_RANGE[1] }}
        help={<><span className={`d-badge ${tv.cls}`}>{tv.label}</span> Shown in the browser tab and as the blue link in Google. About 50 to 60 characters.</>}
      />
      <TextArea
        label="Description in Google"
        value={value.metaDescription || ''}
        onChange={(metaDescription) => onChange({ ...value, metaDescription })}
        counter={{ ideal: DESC_RANGE[0], max: DESC_RANGE[1] }}
        rows={3}
        help={<><span className={`d-badge ${dv.cls}`}>{dv.label}</span> The summary under the link. About 140 to 160 characters saying what the page is about. {'{{site:phone}}'} is the practice phone number.</>}
      />
      <div className="d-field">
        <span className="d-label">Share image</span>
        <div className="d-image">
          <div className="d-image-thumb" style={{ backgroundImage: `url("${share}")` }} />
          <div className="d-image-info">
            <div className="src">{value.ogImage ? 'Chosen for this page' : 'The website’s default share image (Site Settings)'}</div>
            <div className="d-actions">
              <button type="button" className="d-btn sm" onClick={() => setPick(true)}>
                Choose from library / Upload
              </button>
              {value.ogImage && (
                <button type="button" className="d-btn sm ghost" onClick={() => onChange({ ...value, ogImage: '', ogImageMedia: null })}>
                  Use the default
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="d-help">Shown when the page is shared on Facebook or in messages. 1200 x 630 pixels works best.</div>
      </div>
      <Check
        label="Hide this page from Google"
        checked={Boolean(value.noindex) || lockedNoindex}
        onChange={(noindex) => !lockedNoindex && onChange({ ...value, noindex })}
        help={lockedNoindex ? 'This page is always hidden from Google (it is shown only for addresses that do not exist).' : 'Also takes it out of the sitemap. Leave unticked unless GYA says otherwise.'}
      />
      {isAdmin && (
        <TextInput label="Canonical address (GYA only)" value={value.canonical || ''} onChange={(canonical) => onChange({ ...value, canonical })} placeholder={url} help="Leave empty: the page's own address is used." />
      )}
      {pick && (
        <MediaPicker
          onClose={() => setPick(false)}
          onSelect={(m) => {
            onChange({ ...value, ogImage: mediaFull(m), ogImageMedia: m.id });
            setPick(false);
          }}
        />
      )}
    </div>
  );
}
