import type { Extensions } from '@tiptap/core';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import { Markdown, MarkdownManager } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';

/**
 * What the Texte mode knows: the toolbar's styles, plus tables and task
 * items (no button: kept and edited as they come), read from and written
 * to Markdown.
 */
export function richTextExtensions(): Extensions {
  return [
    StarterKit.configure({
      link: {
        openOnClick: false,
        autolink: true,
        protocols: ['http', 'https', 'mailto'],
      },
    }),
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
