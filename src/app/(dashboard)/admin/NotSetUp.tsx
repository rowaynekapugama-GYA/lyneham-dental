/** Shown at /admin until the database is connected (no DATABASE_URL). The public website is unaffected. */
export function NotSetUp() {
  return (
    <div className="d-login">
      <div className="d-login-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/logo.png" alt="Lyneham Dental Care" />
        <h1>The dashboard isn&apos;t set up yet</h1>
        <p style={{ textAlign: 'center', color: 'var(--d-muted)' }}>
          The website is working as normal. GYA is connecting the dashboard; once it is ready you will be able to sign in here.
        </p>
      </div>
    </div>
  )
}
