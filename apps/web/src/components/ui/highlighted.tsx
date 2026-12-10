import { Fragment } from 'react';
import { highlights } from '../../lib/fold';

/**
 * A text with the query marked wherever it shows, case and accents ignored
 * (as the filters search).
 */
export function Highlighted({ text, query }: { text: string; query: string }) {
  const places = highlights(text, query);
  if (!places.length) return text;
  return (
    <>
      {places.map(([start, end], i) => (
        <Fragment key={start}>
          {text.slice(places[i - 1]?.[1] ?? 0, start)}
          <mark className="rounded-xs bg-brand/25 text-inherit dark:bg-brand/55">
            {text.slice(start, end)}
          </mark>
        </Fragment>
      ))}
      {text.slice(places.at(-1)![1])}
    </>
  );
}
