'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { Icons } from './Icons';
import { useToast } from './Toast';
import { api } from '../lib/api';

type Status = {
  lastChangedAt?: string | null;
  lastPublishedAt?: string | null;
  lastPublishedBy?: string | null;
  lastPublishResult?: string | null;
  hookConfigured?: boolean;
  role?: string;
};
import { fmtWhen as fmt } from '../lib/site';

/**
 * Saving in the dashboard changes the dashboard only. Publish website asks
 * Vercel to rebuild the site with everything saved so far (two to three minutes).
 */
export function PublishPanel({ compact = false, showImport = false }: { compact?: boolean; showImport?: boolean }) {
  const toast = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setStatus(await api.get<Status>('/api/dashboard/status'));
    } catch {
      /* panel is informational */
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const pending = Boolean(status?.lastChangedAt && (!status.lastPublishedAt || new Date(status.lastChangedAt) > new Date(status.lastPublishedAt)));

  const publish = async () => {
    setBusy('publish');
    try {
      const r = await api.post('/api/dashboard/publish');
      toast(r.message || (r.ok ? 'Publishing started.' : 'Publishing is not set up yet.'), r.ok ? 'success' : 'error');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(null);
      void load();
    }
  };
  const importContent = async (overwrite: boolean) => {
    if (overwrite && !window.confirm('Make every page, the footer, Site Settings, the blog posts and the redirects match the files in the repo? Each page\'s dashboard version is kept in its history.')) return;
    setBusy('import');
    try {
      const r = await api.post(`/api/dashboard/import?mode=${overwrite ? 'reset' : 'missing'}`);
      toast(`${overwrite ? 'Reset from files' : 'Imported'}: ${r.added} added, ${r.updated} updated, ${r.removed} removed.`, 'success');
      window.location.reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(null);
      void load();
    }
  };
  const Rocket = Icons.rocket;
  const Warn = Icons.warning;
  const Ok = Icons.check;

  return (
    <>
    <div className={`d-notice ${pending ? 'warn' : 'ok'}`} role="status">
      {pending ? <Warn width={22} height={22} /> : <Ok width={22} height={22} />}
      <div className="grow">
        <strong>{pending ? 'You have changes that are not on the website yet.' : `The website is up to date${status?.lastPublishedAt ? `, published ${fmt(status.lastPublishedAt)}${status.lastPublishedBy ? ` by ${status.lastPublishedBy}` : ''}` : ''}.`}</strong>
        {!compact && (
          <small>
            Last published {fmt(status?.lastPublishedAt)}
            {status?.lastPublishedBy ? ` by ${status.lastPublishedBy}` : ''} · Last change {fmt(status?.lastChangedAt)}
            {status?.lastPublishResult ? ` · ${status.lastPublishResult}` : ''}
          </small>
        )}
      </div>
      <div className="d-actions">
        <button className="d-btn primary" onClick={publish} disabled={busy !== null}>
          <Rocket /> {busy === 'publish' ? 'Publishing...' : 'Publish website'}
        </button>
        {showImport && status?.role === 'admin' && (
          <>
            <button className="d-btn" onClick={() => importContent(false)} disabled={busy !== null}>
              {busy === 'import' ? 'Importing...' : 'Import missing content'}
            </button>
            <button className="d-btn ghost sm" onClick={() => importContent(true)} disabled={busy !== null}>
              Reset from files
            </button>
          </>
        )}
      </div>
    </div>
    {status && !status.hookConfigured && (
      <div className="d-notice danger" role="status">
        <Warn width={22} height={22} />
        <div className="grow">
          <strong>Publishing is not connected yet.</strong>
          <small>Your changes are saved, but Publish website cannot put them live until GYA adds the Vercel deploy hook (PUBLISH_HOOK_URL).</small>
        </div>
      </div>
    )}
    </>
  );
}