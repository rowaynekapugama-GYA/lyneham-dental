'use client';
import React, { useState } from 'react';

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
          const r = await post('/api/users/login', { email: email.trim(), password });
          if (!r.ok) {
            const m = String(r.data?.errors?.[0]?.message || '');
            setError(/locked/i.test(m) ? 'Too many tries. The account is locked for 15 minutes.' : 'That email or password is not right. Please try again.');
            return;
          }
          window.location.href = r.data?.user?.mustChangePassword ? '/admin/change-password' : '/admin';
        } catch {
          setError('Could not reach the website. Please try again.');
        } finally {
          setBusy(false);
        }
      }}
    >
      {error && <div className="d-notice danger" role="alert">{error}</div>}
      <div className="d-field">
        <label htmlFor="email">Email</label>
        <input id="email" className="d-input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div className="d-field">
        <label htmlFor="password">Password</label>
        <input id="password" className="d-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </div>
      <button className="d-btn primary" type="submit" disabled={busy}>
        {busy ? 'Signing in...' : 'Sign in'}
      </button>
      <p className="d-help" style={{ textAlign: 'center', marginTop: 14 }}>
        Forgotten your password? Ask GYA to reset it.
      </p>
    </form>
  );
}

/** Only while ALLOW_FIRST_USER is set and there are no users: the first account, always a GYA admin. */
export function FirstUserForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError('');
        if (pw !== pw2) return setError('The two passwords do not match.');
        setBusy(true);
        try {
          const r = await post('/api/dashboard/first-user', { name, email: email.trim(), password: pw });
          if (!r.ok) return setError(r.data?.error || 'That did not work. Please try again.');
          const l = await post('/api/users/login', { email: email.trim(), password: pw });
          window.location.href = l.ok ? '/admin' : '/admin/login';
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="d-notice info">
        <div className="grow">This makes the first GYA administrator. Remove ALLOW_FIRST_USER in Vercel straight after.</div>
      </div>
      {error && <div className="d-notice danger" role="alert">{error}</div>}
      <div className="d-field">
        <label htmlFor="name">Your name</label>
        <input id="name" className="d-input" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="d-field">
        <label htmlFor="email">Email</label>
        <input id="email" className="d-input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div className="d-field">
        <label htmlFor="pw">Password</label>
        <input id="pw" className="d-input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
        <div className="d-help">At least 10 characters, with letters and numbers.</div>
      </div>
      <div className="d-field">
        <label htmlFor="pw2">Password again</label>
        <input id="pw2" className="d-input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
      </div>
      <button className="d-btn primary" type="submit" disabled={busy}>
        {busy ? 'Creating...' : 'Create the first login'}
      </button>
    </form>
  );
}

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const [current, setCurrent] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setErr('');
        if (pw.length < 10 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return setErr('Use at least 10 characters with letters and numbers.');
        if (pw !== pw2) return setErr('The two new passwords do not match.');
        setBusy(true);
        try {
          const r = await post('/api/dashboard/change-password', { current, password: pw });
          if (!r.ok) return setErr(r.data?.error || 'That did not work. Please try again.');
          window.location.href = '/admin';
        } finally {
          setBusy(false);
        }
      }}
    >
      {forced && (
        <div className="d-notice info">
          <div className="grow">Welcome. Before you start, please choose your own password in place of the temporary one.</div>
        </div>
      )}
      {err && <div className="d-notice danger" role="alert">{err}</div>}
      <div className="d-field">
        <label htmlFor="cur">Current password</label>
        <input id="cur" className="d-input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="d-field">
        <label htmlFor="pw">New password</label>
        <input id="pw" className="d-input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <div className="d-help">At least 10 characters, with letters and numbers.</div>
      </div>
      <div className="d-field">
        <label htmlFor="pw2">New password again</label>
        <input id="pw2" className="d-input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      </div>
      <button className="d-btn primary" type="submit" disabled={busy}>
        {busy ? 'Saving...' : 'Save my new password'}
      </button>
    </form>
  );
}
