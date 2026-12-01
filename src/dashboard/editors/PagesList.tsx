'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { fmtWhen } from '../lib/site';

type Row = { key: string; title: string; route: string | null; group: string; updatedAt: string; updatedBy: string };

export function PagesList({ rows, groups, base }: { rows: Row[]; groups: string[]; base: string }) {
  const [q, setQ] = useState('');
  const match = (r: Row) => !q.trim() || `${r.title} ${r.route || ''}`.toLowerCase().includes(q.trim().toLowerCase());
  return (
    <>
      <input className="d-input" type="search" placeholder="Search pages by name or address" aria-label="Search pages" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 420, marginBottom: 18 }} />
      {groups.map((g) => {
        const list = rows.filter((r) => r.group === g && match(r));
        if (!list.length) return null;
        return (
          <div key={g} className="d-card tight" style={{ marginBottom: 18 }}>
            <div style={{ padding: '16px 20px 0' }}>
              <h2>{g}</h2>
            </div>
            <table className="d-table">
              <thead>
                <tr>
                  <th>Page</th>
                  <th>Last updated</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.key}>
                    <td>
                      <Link className="title" href={`/admin/pages/${p.key}`}>
                        {p.title}
                      </Link>
                      <div className="muted">{p.route || 'Shown when an address does not exist (404)'}</div>
                    </td>
                    <td className="muted">
                      {fmtWhen(p.updatedAt)}
                      {p.updatedBy ? <div>{p.updatedBy}</div> : null}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Link className="d-btn sm" href={`/admin/pages/${p.key}`}>
                        Edit
                      </Link>{' '}
                      {p.route && (
                        <a className="d-btn sm ghost" href={`${base}${p.route}`} target="_blank" rel="noopener">
                          View
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
      {(!q.trim() || 'header menu footer'.includes(q.trim().toLowerCase())) && (
        <div className="d-card tight">
          <div style={{ padding: '16px 20px 0' }}>
            <h2>Shared parts</h2>
          </div>
          <table className="d-table">
            <tbody>
              <tr>
                <td>
                  <Link className="title" href="/admin/pages/site">
                    Header, menu and footer
                  </Link>
                  <div className="muted">Shown on every page</div>
                </td>
                <td style={{ textAlign: 'right' }}>
                  <Link className="d-btn sm" href="/admin/pages/site">
                    Edit
                  </Link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
