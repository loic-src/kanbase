import type { Extensions } from '@tiptap/core';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import Paragraph from '@tiptap/extension-paragraph';
import { TableKit } from '@tiptap/extension-table';
import { Markdown, MarkdownManager } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';

/**
 * Escapes what would start a block at the head of a line of text (`- `,
 * `+ `, `# `, `1. `, `2) `, a `---` or `===` underline): Tiptap escapes
 * `*` and `_`, not these, so « 1. pas une liste » would become a list.
 */
export function escapeLineStarts(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .replace(/^(\s{0,3})([-+#=])/, (match, indent: string, mark: string) =>
          /^\s{0,3}(?:[-+](?:\s|$)|#{1,6}(?:\s|$)|=+\s*$|-+\s*$)/.test(line)
            ? `${indent}\\${mark}`
            : match,
        )
        .replace(/^(\s{0,3}\d{1,9})([.)])(?=\s|$)/, '$1\\$2'),
    )
    .join('\n');
}

// A paragraph's text stays text when read back.
const TextParagraph = Paragraph.extend({
  renderMarkdown(node, helpers, context) {
    return escapeLineStarts(this.parent?.(node, helpers, context) ?? '');
  },
});

/**
 * What the Texte mode knows: the toolbar's styles, plus tables and task
 * items (no button: kept and edited as they come), read from and written
 * to Markdown.
 */
export function richTextExtensions(): Extensions {
  return [
    StarterKit.configure({
      paragraph: false,
      link: {
        openOnClick: false,
        autolink: true,
        protocols: ['http', 'https', 'mailto'],
      },
    }),
    TextParagraph,
    TableKit,
    TaskList,
    TaskItem.configure({ nested: true }),
    Markdown,
  ];
}

let manager: MarkdownManager | null = null;

/**
 * The Markdown as the Texte mode writes it back (`*` lists become `-`…):
 * what an untouched description looks like after a trip through it.
 */
export function normalizeMarkdown(markdown: string): string {
  manager ??= new MarkdownManager({ extensions: richTextExtensions() });
  return manager.serialize(manager.parse(markdown));
}
