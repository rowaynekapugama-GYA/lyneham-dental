'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { api, mediaFull } from '../lib/api';
import { useToast } from '../ui/Toast';
import { Check, HelpBox, TextArea, TextInput } from '../ui/fields';
import { MediaPicker } from '../ui/MediaPicker';
import { setDirty } from '../ui/dirty';

type Hours = { day: string; open: boolean; opens: string; closes: string };
type Settings = {
  practiceName: string; phone: string; email: string;
  address: { street: string; suburb: string; state: string; postcode: string; landmark: string };
  hours: Hours[]; abn: string; cdbsAges: string; areaServed: string; acceptingNewPatients: boolean;
  bookingUrl: string; mapLink: string; mapEmbed: string; mapCid: string;
  tracking: { gtmId: string }; hideFromGoogle: boolean; seoDefaults: { ogImage: string; ogImageMedia?: number | string | null };
  [k: string]: unknown;
};

/** Only settings the website actually shows. Each one says where it appears. */
export function SettingsForm({ initial, recipients, copies, isAdmin }: { initial: Settings; recipients: string | null; copies: string | null; isAdmin: boolean }) {
  const toast = useToast();
  const [s, setS] = useState<Settings>(initial);
  const [saved, setSaved] = useState<Settings>(initial);
  const [rec, setRec] = useState(recipients || '');
  const [savedRec, setSavedRec] = useState(recipients || '');
  const [cc, setCc] = useState(copies || '');
  const [savedCc, setSavedCc] = useState(copies || '');
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(false);
  const dirty = useMemo(() => JSON.stringify(s) !== JSON.stringify(saved) || rec !== savedRec || cc !== savedCc, [s, saved, rec, savedRec, cc, savedCc]);
  useEffect(() => {
    setDirty(dirty);
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => () => setDirty(false), []);
  const a = s.address;
  const setA = (patch: Partial<Settings['address']>) => setS({ ...s, address: { ...a, ...patch } });
  const setDay = (i: number, patch: Partial<Hours>) => setS({ ...s, hours: s.hours.map((h, j) => (j === i ? { ...h, ...patch } : h)) });

  const save = async () => {
    setBusy(true);
    try {
      const r = await api.patch('/api/dashboard/settings', { settings: s, enquiryRecipients: isAdmin ? rec : undefined, enquiryCc: isAdmin ? cc : undefined });
      setS(r.settings);
      setSaved(r.settings);
      if (isAdmin) {
        setRec(r.enquiryRecipients || '');
        setSavedRec(r.enquiryRecipients || '');
        setCc(r.enquiryCc || '');
        setSavedCc(r.enquiryCc || '');
      }
      toast('Saved. Click Publish website on the dashboard to update every page.', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 860 }}>
      <div className="d-save-bar">
        <span className={`state ${dirty ? 'dirty' : ''}`}>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
        <div className="d-topbar-spacer" />
        <button className="d-btn primary" onClick={save} disabled={busy || !dirty}>
          {busy ? 'Saving...' : 'Save settings'}
        </button>
      </div>

      <div className="d-card">
        <h2>Practice details</h2>
        <TextInput label="Practice name" value={s.practiceName} onChange={(practiceName) => setS({ ...s, practiceName })} help="The name Google is given for the practice." />
        <div className="d-row">
          <TextInput label="Phone" value={s.phone} onChange={(phone) => setS({ ...s, phone })} help="Every phone number and Call button on the website, for example 02 6249 1785." />
          <TextInput label="Email" type="email" value={s.email} onChange={(email) => setS({ ...s, email })} help="Shown in the footer and on the contact page." />
        </div>
        <div className="d-row">
          <TextInput label="Street address" value={a.street} onChange={(street) => setA({ street })} />
          <TextInput label="Suburb" value={a.suburb} onChange={(suburb) => setA({ suburb })} />
        </div>
        <div className="d-row">
          <TextInput label="State" value={a.state} onChange={(state) => setA({ state })} />
          <TextInput label="Postcode" value={a.postcode} onChange={(postcode) => setA({ postcode })} />
        </div>
        <TextInput label="Where to find us (optional)" value={a.landmark} onChange={(landmark) => setA({ landmark })} help="Shown after the address in some places, for example: at the Lyneham Shops." />
        <div className="d-row">
          <TextInput label="ABN" value={s.abn} onChange={(abn) => setS({ ...s, abn })} help="Shown in the footer." />
          <TextInput label="CDBS ages" value={s.cdbsAges} onChange={(cdbsAges) => setS({ ...s, cdbsAges })} help='Child Dental Benefits Schedule, as in "children aged 2 to 17". Check the current ages with Services Australia.' />
        </div>
      </div>

      <div className="d-card">
        <h2>Opening hours</h2>
        <HelpBox>Shown in the header, the footer, the contact page and to Google. Days with the same hours are joined up, for example Monday to Friday, 8.30am to 5.30pm.</HelpBox>
        <table className="d-table">
          <tbody>
            {s.hours.map((h, i) => (
              <tr key={h.day}>
                <td style={{ width: 130 }}>
                  <strong>{h.day}</strong>
                </td>
                <td style={{ width: 110 }}>
                  <label className="d-check">
                    <input type="checkbox" checked={h.open} onChange={(e) => setDay(i, { open: e.target.checked, opens: h.opens || '08:30', closes: h.closes || '17:30' })} />
                    <span>{h.open ? 'Open' : 'Closed'}</span>
                  </label>
                </td>
                <td>
                  {h.open && (
                    <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <input className="d-input" type="time" aria-label={`${h.day} opens`} value={h.opens} onChange={(e) => setDay(i, { opens: e.target.value })} style={{ maxWidth: 140 }} />
                      <span>to</span>
                      <input className="d-input" type="time" aria-label={`${h.day} closes`} value={h.closes} onChange={(e) => setDay(i, { closes: e.target.value })} style={{ maxWidth: 140 }} />
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="d-card">
        <h2>Booking and map</h2>
        <TextInput label="Booking link (Zavy)" value={s.bookingUrl} onChange={(bookingUrl) => setS({ ...s, bookingUrl })} help="The online booking page shown on Book Online. Every Book button on the website goes to Book Online." />
        <TextInput label="Map and directions link" value={s.mapLink} onChange={(mapLink) => setS({ ...s, mapLink })} help="Where Get directions and the address links go (the practice on Google Maps)." />
      </div>

      <div className="d-card">
        <h2>SEO defaults</h2>
        <div className="d-field">
          <span className="d-label">Default share image</span>
          <div className="d-image">
            <div className="d-image-thumb" style={{ backgroundImage: `url("${s.seoDefaults.ogImage}")` }} />
            <div className="d-image-info">
              <div className="src">Used when a page is shared on Facebook or in messages, unless the page has its own.</div>
              <button type="button" className="d-btn sm" onClick={() => setPick(true)}>
                Choose from library / Upload
              </button>
            </div>
          </div>
          <div className="d-help">1200 x 630 pixels works best.</div>
        </div>
      </div>

      {isAdmin && (
        <div className="d-card" style={{ borderColor: 'var(--d-cyan)' }}>
          <h2>GYA only</h2>
          <TextArea label="Map embed address" value={s.mapEmbed} onChange={(mapEmbed) => setS({ ...s, mapEmbed })} rows={2} help="The Google map on the contact page (the address of the embed, not the whole iframe)." />
          <TextInput label="Google Tag Manager container ID" value={s.tracking.gtmId} onChange={(gtmId) => setS({ ...s, tracking: { gtmId } })} placeholder="GTM-XXXXXXX" help="Loads at the top of every page on lynehamdentalcare.com.au only, after Publish website; never on vercel.app or preview addresses, or in the dashboard. Empty loads no tracking at all. GA4 and the Meta Pixel are added inside Tag Manager." />
          <div className="d-row">
            <TextInput label="Enquiry recipients" value={rec} onChange={setRec} help="Who the enquiry emails go to (To), comma separated. Empty uses ENQUIRY_TO in Vercel, then admin@lynehamdentalcare.com.au." />
            <TextInput label="Enquiry copies (CC)" value={cc} onChange={setCc} help="Copied on every enquiry (CC), comma separated. Empty uses ENQUIRY_CC in Vercel, then rowayne@gyaclients.com. Anyone already in To is left out." />
          </div>
          <div className="d-row">
            <TextInput label="Google Maps place number (CID)" value={s.mapCid} onChange={(mapCid) => setS({ ...s, mapCid })} help="For the practice's details given to Google." />
            <TextInput label="Area served" value={s.areaServed} onChange={(areaServed) => setS({ ...s, areaServed })} help="For the practice's details given to Google." />
          </div>
          <Check label="Accepting new patients (told to Google)" checked={s.acceptingNewPatients} onChange={(acceptingNewPatients) => setS({ ...s, acceptingNewPatients })} />
          <Check label="Hide the whole website from Google" checked={s.hideFromGoogle} onChange={(hideFromGoogle) => setS({ ...s, hideFromGoogle })} help="Every page gets noindex, the sitemap is emptied and robots.txt asks search engines to stay away. Only for emergencies." />
        </div>
      )}
      {pick && (
        <MediaPicker
          onClose={() => setPick(false)}
          onSelect={(m) => {
            setS({ ...s, seoDefaults: { ogImage: mediaFull(m), ogImageMedia: m.id } });
            setPick(false);
          }}
        />
      )}
    </div>
  );
}
