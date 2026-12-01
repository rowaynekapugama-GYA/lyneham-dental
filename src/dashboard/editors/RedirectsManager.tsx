'use client';
import React, { useState } from 'react';
import { api } from '../lib/api';
import { useToast } from '../ui/Toast';
import { Select, TextInput } from '../ui/fields';

type R = { id: number | string; from: string; to: string; permanent: boolean };

/** GYA only. Extra redirects (the old Drupal addresses are built in and listed in README-CMS.md). */
export function RedirectsManager({ initial }: { initial: R[] }) {
  const toast = useToast();
  const [rows, setRows] = useState<R[]>(initial);
  const [form, setForm] = useState({ from: '', to: '', type: '301' });
  const [busy, setBusy] = useState(false);
  const add = async () => {
    const from = '/' + form.from.trim().replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, '');
    const to = form.to.trim();
    if (!/^\/[^\s]*$/.test(from) || from === '/') return toast('From must be an address on this site, for example /old-page/.', 'error');
    if (!/^(\/[^\s]*|https:\/\/[^\s]+)$/.test(to)) return toast('To must be a page on this site (/services/) or a full https:// address.', 'error');
    setBusy(true);
    try {
      const r = await api.post<{ doc: R }>('/api/redirects', { from, to, permanent: form.type === '301' });
      setRows([...rows, r.doc].sort((a, b) => a.from.localeCompare(b.from)));
      setForm({ from: '', to: '', type: '301' });
      toast('Redirect added. It works after Publish website.', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="d-card" style={{ maxWidth: 860 }}>
        <h2>Add a redirect</h2>
        <div className="d-row">
          <TextInput label="From (an old address on this site)" value={form.from} onChange={(from) => setForm({ ...form, from })} placeholder="/old-page/" />
          <TextInput label="To" value={form.to} onChange={(to) => setForm({ ...form, to })} placeholder="/services/ or https://..." />
        </div>
        <Select label="Type" value={form.type} onChange={(type) => setForm({ ...form, type })} options={[{ label: 'Permanent (301, the usual)', value: '301' }, { label: 'Temporary (302)', value: '302' }]} />
        <button className="d-btn primary" disabled={busy || !form.from || !form.to} onClick={add}>
          {busy ? 'Adding...' : 'Add redirect'}
        </button>
      </div>
      <div className="d-card tight">
        {rows.length ? (
          <table className="d-table">
            <thead>
              <tr>
                <th>From</th>
                <th>To</th>
                <th>Type</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.from}</td>
                  <td>{r.to}</td>
                  <td className="muted">{r.permanent ? 'Permanent' : 'Temporary'}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      className="d-btn sm danger"
                      onClick={async () => {
                        if (!window.confirm(`Remove the redirect from ${r.from}?`)) return;
                        try {
                          await api.delete(`/api/redirects/${r.id}`);
                          setRows(rows.filter((x) => x.id !== r.id));
                          toast('Removed. It stops working after Publish website.', 'success');
                        } catch (e) {
                          toast((e as Error).message, 'error');
                        }
                      }}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="d-empty">No extra redirects. The 43 old addresses from the previous website are built in.</div>
        )}
      </div>
    </>
  );
}
