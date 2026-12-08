/* eslint-disable @next/next/no-img-element -- static SVG logos, no resizing needed */

/** Temporary page, replaced by the landing page. */
export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-dots">
      {/* One logo per theme: the gaps between the slabs match the background. */}
      <img
        className="block dark:hidden"
        src="/lockup-light.svg"
        alt="Kanbase"
        width={230}
        height={64}
      />
      <img
        className="hidden dark:block"
        src="/lockup-dark.svg"
        alt="Kanbase"
        width={230}
        height={64}
      />
      <p className="text-ink-muted">Kanbase arrive bientôt.</p>
    </main>
  );
}
