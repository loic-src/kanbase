import {
  isSafeHref,
  type RichTextDoc,
  type RichTextMark,
  type RichTextNode,
} from '@kanbase/shared';
import type { ReactNode } from 'react';
import { cn } from '../../../lib/utils';

/**
 * The design system's kb-md, for a rich text shown or edited. Its headings
 * sit under the section's own (h3): one level, the kb-md h3 style.
 */
export const richTextClasses = [
  'text-sm/[22px] text-ink wrap-anywhere',
  '[&_a]:text-brand-text [&_a]:underline-offset-2 [&_a:hover]:underline',
  '[&>:first-child]:mt-0 [&>:last-child]:mb-0',
  '[&_ol]:mb-2.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2.5 [&_ul]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5',
  // A list item holds a paragraph: tight lists.
  '[&_li>p]:mb-0',
  '[&_blockquote]:mb-2.5 [&_blockquote]:border-l-3 [&_blockquote]:border-line-strong [&_blockquote]:pl-3 [&_blockquote]:text-ink-muted',
  '[&_code]:rounded-sm [&_code]:bg-column [&_code]:px-1 [&_code]:py-px [&_code]:text-[13px]',
  '[&_pre]:mb-2.5 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-column [&_pre]:p-3 [&_pre_code]:p-0',
  '[&_table]:mb-2.5 [&_table]:border-collapse [&_td]:border [&_td]:border-line [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-line [&_th]:px-2 [&_th]:py-1 [&_th]:text-left',
].join(' ');

/** The kb-md heading style, for every level. */
export const richTextHeadingClass = 'mt-4 mb-1.5 text-[15px]/5 font-bold';

/** A text with its marks, innermost first as the editor stores them. */
function marked(text: string, marks: RichTextMark[] = []): ReactNode {
  return marks.reduce<ReactNode>((inner, mark) => {
    switch (mark.type) {
      case 'bold':
        return <strong>{inner}</strong>;
      case 'italic':
        return <em>{inner}</em>;
      case 'strike':
        return <s>{inner}</s>;
      case 'code':
        return <code>{inner}</code>;
      case 'link':
        // An unsafe target (javascript:) stays plain text.
        return isSafeHref(mark.attrs?.href) ? (
          <a href={mark.attrs.href} target="_blank" rel="noopener noreferrer">
            {inner}
          </a>
        ) : (
          inner
        );
      default:
        return inner;
    }
  }, text);
}

function children(node: RichTextNode): ReactNode[] {
  return (node.content ?? []).map((child, index) => (
    <Node key={index} node={child} />
  ));
}

/** One node of the document; one the editor never writes shows nothing. */
function Node({ node }: { node: RichTextNode }): ReactNode {
  switch (node.type) {
    case 'text':
      return marked(node.text ?? '', node.marks);
    case 'paragraph':
      return <p>{children(node)}</p>;
    case 'heading':
      // Under the section's own title (h3): one level.
      return <h4 className={richTextHeadingClass}>{children(node)}</h4>;
    case 'bulletList':
      return <ul>{children(node)}</ul>;
    case 'orderedList': {
      const start = node.attrs?.start;
      return (
        <ol start={typeof start === 'number' ? start : undefined}>
          {children(node)}
        </ol>
      );
    }
    case 'listItem':
      return <li>{children(node)}</li>;
    case 'blockquote':
      return <blockquote>{children(node)}</blockquote>;
    case 'codeBlock':
      return (
        <pre>
          <code>{children(node)}</code>
        </pre>
      );
    case 'horizontalRule':
      return <hr />;
    case 'hardBreak':
      return <br />;
    default:
      return null;
  }
}

/**
 * A card's rich text, shown without an editor: drawn here from the
 * document (the nodes and marks the API accepts), so the board page does
 * not load Tiptap until a description is edited. Links open in a new tab,
 * without a hold on this page; an unsafe target (javascript:) is no link.
 */
export function RichText({
  doc,
  className,
}: {
  doc: RichTextDoc;
  className?: string;
}) {
  return <div className={cn(richTextClasses, className)}>{children(doc)}</div>;
}
