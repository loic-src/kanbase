/** A mark on a rich text's text (bold, link…), as Tiptap writes it. */
export interface RichTextMark {
  type: string;
  attrs?: Record<string, unknown>;
}

/** A node of a rich text (paragraph, list, text…), as Tiptap writes it. */
export interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  marks?: RichTextMark[];
  text?: string;
}

/** A rich text: the document of the editor (Tiptap JSON). */
export interface RichTextDoc extends RichTextNode {
  type: 'doc';
}

/** The most characters of text a card's description holds. */
export const DESCRIPTION_MAX = 10000;

/** The characters of text a rich text holds (what DESCRIPTION_MAX counts). */
export function richTextLength(node: RichTextNode | null): number {
  if (!node) return 0;
  return (
    (node.text?.length ?? 0) +
    (node.content ?? []).reduce((sum, child) => sum + richTextLength(child), 0)
  );
}

const TEXT_BLOCKS = new Set(['paragraph', 'heading', 'codeBlock']);

/** A rich text as plain text: one line per paragraph, heading or code block. */
export function richTextPlainText(doc: RichTextNode | null): string {
  if (!doc) return '';
  if (doc.type === 'text') return doc.text ?? '';
  if (doc.type === 'hardBreak') return '\n';
  const inner = (doc.content ?? []).map(richTextPlainText).join('');
  return TEXT_BLOCKS.has(doc.type) ? `${inner}\n` : inner;
}

/**
 * The most characters of JSON a rich text takes: enough for DESCRIPTION_MAX
 * characters in very short lines, which cost up to a hundred each.
 */
export const RICH_TEXT_JSON_MAX = 1_000_000;
const DEPTH_MAX = 20;

type Attrs = Record<string, unknown>;
/** Why the attributes are wrong, or null. */
type AttrsCheck = (attrs: Attrs) => string | null;

const isNull = (value: unknown) => value === null || value === undefined;

/** Not what every object inherits, such as `constructor`. */
const own = <T>(record: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(record, key) ? record[key] : undefined;

const only =
  (rules: Record<string, (value: unknown) => boolean>): AttrsCheck =>
  (attrs) => {
    for (const [key, value] of Object.entries(attrs)) {
      const rule = own(rules, key);
      if (!rule) return `unknown attribute ${key}`;
      if (!rule(value)) return `invalid attribute ${key}`;
    }
    return null;
  };

const SAFE_HREF = /^(https?:\/\/|mailto:)/i;

/**
 * A link target safe to follow: http(s) or mailto, never javascript: or
 * data:. What the API accepts, and what a rich text shows as a link.
 */
export function isSafeHref(href: unknown): href is string {
  return (
    typeof href === 'string' && href.length <= 2000 && SAFE_HREF.test(href)
  );
}

/** The nodes the editor writes: allowed attributes, and whether it holds text. */
const NODES: Record<string, { attrs?: AttrsCheck; leaf?: boolean }> = {
  paragraph: {},
  heading: {
    attrs: only({
      level: (v) =>
        Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 6,
    }),
  },
  bulletList: {},
  orderedList: {
    attrs: only({
      start: (v) => Number.isInteger(v) && (v as number) >= 1,
      type: (v) => isNull(v) || ['1', 'a', 'A', 'i', 'I'].includes(v as string),
    }),
  },
  listItem: {},
  blockquote: {},
  codeBlock: {
    attrs: only({
      language: (v) => isNull(v) || (typeof v === 'string' && v.length <= 30),
    }),
  },
  horizontalRule: { leaf: true },
  hardBreak: { leaf: true },
};

const MARKS: Record<string, AttrsCheck | undefined> = {
  bold: undefined,
  italic: undefined,
  strike: undefined,
  code: undefined,
  link: only({
    href: isSafeHref,
    target: (v) => isNull(v) || v === '_blank',
    rel: (v) => isNull(v) || (typeof v === 'string' && v.length <= 100),
    class: isNull,
    title: (v) => isNull(v) || (typeof v === 'string' && v.length <= 300),
  }),
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function checkKeys(node: Record<string, unknown>, allowed: string[]) {
  const extra = Object.keys(node).find((key) => !allowed.includes(key));
  return extra ? `unknown key ${extra}` : null;
}

function checkMarks(marks: unknown): string | null {
  if (!Array.isArray(marks)) return 'marks must be a list';
  for (const mark of marks) {
    if (!isObject(mark) || typeof mark.type !== 'string') return 'invalid mark';
    if (!Object.hasOwn(MARKS, mark.type)) return `unknown mark ${mark.type}`;
    const check = MARKS[mark.type];
    const problem =
      checkKeys(mark, ['type', 'attrs']) ??
      (check
        ? isObject(mark.attrs) && typeof mark.attrs.href === 'string'
          ? check(mark.attrs)
          : 'a link needs an href'
        : checkNoAttrs(mark.attrs));
    if (problem) return problem;
  }
  return null;
}

function checkNoAttrs(attrs: unknown): string | null {
  return attrs === undefined || (isObject(attrs) && !Object.keys(attrs).length)
    ? null
    : 'unexpected attributes';
}

/** Counts the text as it goes; why the node is wrong, or null. */
function checkNode(
  node: unknown,
  depth: number,
  count: { text: number },
): string | null {
  if (depth > DEPTH_MAX) return 'too deep';
  if (!isObject(node) || typeof node.type !== 'string') return 'invalid node';

  if (node.type === 'text') {
    if (typeof node.text !== 'string' || node.text === '')
      return 'a text needs characters';
    count.text += node.text.length;
    return (
      checkKeys(node, ['type', 'text', 'marks']) ??
      (node.marks === undefined ? null : checkMarks(node.marks))
    );
  }

  const spec = own(NODES, node.type);
  if (!spec) return `unknown node ${node.type}`;
  const problem =
    checkKeys(
      node,
      spec.leaf ? ['type', 'attrs'] : ['type', 'attrs', 'content'],
    ) ??
    (spec.attrs && node.attrs !== undefined
      ? isObject(node.attrs)
        ? spec.attrs(node.attrs)
        : 'attrs must be an object'
      : checkNoAttrs(node.attrs));
  if (problem) return problem;
  return checkContent(node.content, depth, count);
}

function checkContent(
  content: unknown,
  depth: number,
  count: { text: number },
): string | null {
  if (content === undefined) return null;
  if (!Array.isArray(content)) return 'content must be a list';
  for (const child of content) {
    const problem = checkNode(child, depth + 1, count);
    if (problem) return problem;
  }
  return null;
}

/**
 * Why `value` is not a rich text the editor could have written, or null
 * (the API refuses it; the front end's tests check the editor against it):
 * only its nodes and marks, http(s) and mailto links, at most 10 000
 * characters of text and 1 000 000 of JSON, never without text.
 */
export function richTextProblem(value: unknown): string | null {
  if (!isObject(value) || value.type !== 'doc') return 'the root must be a doc';
  if (JSON.stringify(value).length > RICH_TEXT_JSON_MAX)
    return `more than ${RICH_TEXT_JSON_MAX} characters of JSON`;
  const count = { text: 0 };
  const problem =
    checkKeys(value, ['type', 'content']) ??
    checkContent(value.content, 0, count);
  if (problem) return problem;
  if (count.text === 0) return 'no text: send null to clear it';
  if (count.text > DESCRIPTION_MAX)
    return `more than ${DESCRIPTION_MAX} characters of text`;
  return null;
}
