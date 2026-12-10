import type { ComponentProps } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';

// Every heading of the text sits under the section's own (h3): one level,
// styled as the design system's kb-md h3.
const heading = ({ children }: ComponentProps<'h1'>) => (
  <h4 className="mt-4 mb-1.5 text-[15px]/5 font-bold">{children}</h4>
);

const components: Components = {
  h1: heading,
  h2: heading,
  h3: heading,
  h4: heading,
  h5: heading,
  h6: heading,
  // A link leaves for a new tab, without a hold on this page.
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-brand-text underline-offset-2 hover:underline"
    >
      {children}
    </a>
  ),
};

/** The design system's kb-md: also the look of the Texte editor. */
export const markdownClasses = [
  'text-sm/[22px] text-ink wrap-anywhere',
  '[&>:first-child]:mt-0 [&>:last-child]:mb-0',
  '[&_ol]:mb-2.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2.5 [&_ul]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5',
  '[&_blockquote]:mb-2.5 [&_blockquote]:border-l-3 [&_blockquote]:border-line-strong [&_blockquote]:pl-3 [&_blockquote]:text-ink-muted',
  '[&_code]:rounded-sm [&_code]:bg-column [&_code]:px-1 [&_code]:py-px [&_code]:text-[13px]',
  '[&_pre]:mb-2.5 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-column [&_pre]:p-3 [&_pre_code]:p-0',
  '[&_table]:mb-2.5 [&_table]:border-collapse [&_td]:border [&_td]:border-line [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-line [&_th]:px-2 [&_th]:py-1 [&_th]:text-left',
].join(' ');

/**
 * Markdown typed by the user, rendered as the design system's kb-md
 * (GitHub flavour: struck text, tables, autolinks). Raw HTML is never
 * rendered, and unsafe link targets (javascript:) are dropped.
 */
export function Markdown({
  source,
  className,
}: {
  source: string;
  className?: string;
}) {
  return (
    <div className={cn(markdownClasses, className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
        skipHtml
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
