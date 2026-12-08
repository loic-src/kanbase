/* eslint-disable @next/next/no-img-element -- static SVG logos, no resizing needed */

/** Temporary page, replaced by the landing page. */
export default function Home() {
  return (
    <main
      className="kb-grid"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        minHeight: '100vh',
      }}
    >
      <img
        className="logo-light"
        src="/lockup-light.svg"
        alt="Kanbase"
        width={230}
        height={64}
      />
      <img
        className="logo-dark"
        src="/lockup-dark.svg"
        alt="Kanbase"
        width={230}
        height={64}
      />
      <p style={{ margin: 0, color: 'var(--ink-muted)' }}>
        Kanbase arrive bientôt.
      </p>
    </main>
  );
}
