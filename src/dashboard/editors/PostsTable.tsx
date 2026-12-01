'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '../lib/api';
import { useToast } from '../ui/Toast';
import { fmtDate } from '../lib/site';

type Row = { id: number | string; title: string; slug: string; status: string; category: string; date: string };

export function PostsTable({ rows, base }: { rows: Row[]; base: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | number | null>(null);
  const [f, setF] = useState<'all' | 'published' | 'draft'>('all');
  const [q, setQ] = useState('');
  const act = async (id: Row['id'], fn: () => Promise<unknown>, ok: string) => {
    setBusy(id);
    try {
      await fn();
      toast(ok, 'success');
      router.refresh();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  };
  const shown = rows.filter((r) => (f === 'all' || r.status === f) && (!q.trim() || `${r.title} ${r.slug} ${r.category}`.toLowerCase().includes(q.trim().toLowerCase())));
  const count = (s: string) => rows.filter((r) => s === 'all' || r.status === s).length;
  return (
    <>
      <div className="d-tabs" role="tablist">
        {(['all', 'published', 'draft'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={f === k} className={f === k ? 'active' : ''} onClick={() => setF(k)}>
            {k === 'all' ? 'All' : k === 'published' ? 'Published' : 'Drafts'} ({count(k)})
          </button>
        ))}
      </div>
      <input className="d-input" type="search" placeholder="Search articles" aria-label="Search articles" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 420, marginBottom: 14 }} />
      {!shown.length ? (
        <div className="d-card d-empty">{rows.length ? 'No articles match.' : 'No articles yet. Click Write a new article to start the blog.'}</div>
      ) : (
        <div className="d-card tight">
          <table className="d-table">
            <thead>
              <tr>
                <th>Article</th>
                <th>Category</th>
                <th>Date</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link className="title" href={`/admin/posts/${r.id}`}>
                      {r.title}
                    </Link>
                    <div className="muted">/blog/{r.slug}/</div>
                  </td>
                  <td className="muted">{r.category}</td>
                  <td className="muted">{fmtDate(r.date)}</td>
                  <td>{r.status === 'published' ? <span className="d-badge ok">Published</span> : <span className="d-badge">Draft</span>}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <Link className="d-btn sm" href={`/admin/posts/${r.id}`}>
                      Edit
                    </Link>{' '}
                    {r.status === 'published' ? (
                      <>
                        <a className="d-btn sm ghost" href={`${base}/blog/${r.slug}/`} target="_blank" rel="noopener">
                          View
                        </a>{' '}
                        <button className="d-btn sm ghost" disabled={busy === r.id} onClick={() => act(r.id, () => api.patch(`/api/dashboard/posts/${r.id}`, { status: 'draft' }), 'Unpublished. It leaves the website at the next Publish website.')}>
                          Unpublish
                        </button>
                      </>
                    ) : (
                      <button className="d-btn sm ghost" disabled={busy === r.id} onClick={() => act(r.id, () => api.patch(`/api/dashboard/posts/${r.id}`, { status: 'published' }), 'Published in the dashboard. Click Publish website to put it on the website.')}>
                        Publish
                      </button>
                    )}{' '}
                    <button className="d-btn sm danger" disabled={busy === r.id} onClick={() => window.confirm(`Delete "${r.title}"? This cannot be undone.`) && act(r.id, () => api.delete(`/api/dashboard/posts/${r.id}`), 'Article deleted.')}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
