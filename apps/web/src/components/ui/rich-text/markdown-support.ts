import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

/** The Markdown nodes the Texte mode keeps through a round trip. */
const SUPPORTED = new Set([
  'root',
  'paragraph',
  'heading',
  'text',
  'emphasis',
  'strong',
  'delete',
  'inlineCode',
  'code',
  'blockquote',
  'list',
  'listItem',
  'link',
  'thematicBreak',
  'break',
  'table',
  'tableRow',
  'tableCell',
]);

type Node = { type: string; children?: Node[] };

const parser = unified().use(remarkParse).use(remarkGfm);

const supported = (node: Node): boolean =>
  SUPPORTED.has(node.type) && (node.children ?? []).every(supported);

/**
 * Whether the Texte mode can edit this Markdown without losing anything
 * (read as the description's rendering reads it). An image, raw HTML, a
 * footnote or a reference link keep it in the Markdown mode.
 */
export function isRichTextSafe(markdown: string): boolean {
  return supported(parser.parse(markdown) as Node);
}
