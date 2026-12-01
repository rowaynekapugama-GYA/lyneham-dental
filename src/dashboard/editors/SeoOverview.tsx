'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '../lib/api';
import { useToast } from '../ui/Toast';
import { Modal, TextArea, TextInput } from '../ui/fields';
import { DESC_RANGE, TITLE_RANGE, verdict } from './SeoPanel';

type Row = { kind: 'page' | 'post'; id: string; title: string; route: string | null; metaTitle: string; metaDescription: string; shownTitle: string; shownDescription: string; hidden: boolean };

function Badge({ n, range }: { n: number; range: readonly [number, number] }) {
  const v = verdict(n, range[0], range[1]);
  return <span className={`d-badge ${v.cls}`}>{v.label} ({n})</span>;
}

export function SeoOverview({ rows }: { rows: Row[]; isAdmin: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [worth, setWorth] = useState(false);
  const [edit, setEdit] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const flagged = (r: Row) => !r.hidden && (verdict(r.shownTitle.length, ...TITLE_RANGE).cls !== 'ok' || verdict(r.shownDescription.length, ...DESC_RANGE).cls !== 'ok');
  const shown = rows.filter((r) => !worth || flagged(r));
  const save = async () => {
    if (!edit) return;
    setBusy(true);
    try {
      if (edit.kind === 'page') await api.patch(`/api/dashboard/pages/${edit.id}`, { page: { seo: { metaTitle: edit.metaTitle, metaDescription: edit.metaDescription } } });
      else await api.patch(`/api/dashboard/posts/${edit.id}`, { seoTitle: edit.metaTitle, seoDescription: edit.metaDescription });
      toast('Saved. Click Publish website on the dashboard when you want it live.', 'success');
      setEdit(null);
      router.refresh();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="d-tabs">
        <button className={!worth ? 'active' : ''} onClick={() => setWorth(false)}>
          Everything ({rows.length})
        </button>
        <button className={worth ? 'active' : ''} onClick={() => setWorth(true)}>
          Worth a look ({rows.filter(flagged).length})
        </button>
      </div>
      <div className="d-card tight">
        <table className="d-table">
          <thead>
            <tr>
              <th>Page</th>
              <th>Title in Google</th>
              <th>Description in Google</th>
              <th>Google</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={`${r.kind}-${r.id}`}>
                <td>
                  <Link className="title" href={r.kind === 'page' ? `/admin/pages/${r.id}#seo` : `/admin/posts/${r.id}`}>
                    {r.title}
                  </Link>
                  <div className="muted">{r.route || 'Page not found (404)'}</div>
                </td>
                <td>
                  <Badge n={r.shownTitle.length} range={TITLE_RANGE} />
                  <div className="muted">{r.shownTitle}</div>
                </td>
                <td>
                  <Badge n={r.shownDescription.length} range={DESC_RANGE} />
                  <div className="muted">{r.shownDescription.slice(0, 100)}{r.shownDescription.length > 100 ? '...' : ''}</div>
                </td>
                <td>{r.hidden ? <span className="d-badge warn">Hidden</span> : <span className="d-badge ok">Shown</span>}</td>
                <td style={{ textAlign: 'right' }}>
                  <button className="d-btn sm" onClick={() => setEdit({ ...r })}>
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <Modal
          title={`SEO: ${edit.title}`}
          onClose={() => setEdit(null)}
          footer={
            <>
              <button className="d-btn" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button className="d-btn primary" onClick={save} disabled={busy}>
                {busy ? 'Saving...' : 'Save changes'}
              </button>
            </>
          }
        >
          <TextInput label="Title in Google" value={edit.metaTitle} onChange={(metaTitle) => setEdit({ ...edit, metaTitle })} counter={{ ideal: TITLE_RANGE[0], max: TITLE_RANGE[1] }} help="About 50 to 60 characters." />
          <TextArea label="Description in Google" value={edit.metaDescription} onChange={(metaDescription) => setEdit({ ...edit, metaDescription })} rows={4} counter={{ ideal: DESC_RANGE[0], max: DESC_RANGE[1] }} help="About 140 to 160 characters. {{site:phone}} is the practice phone number." />
        </Modal>
      )}
    </>
  );
}
