import { useId, type ReactNode } from 'react';

/** One block of the account page: its title, then its form. */
export function AccountSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-lg border border-line bg-card p-6 text-ink max-[480px]:p-4"
    >
      <h2 id={titleId} className="m-0 text-base/6 font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}
