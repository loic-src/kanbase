import type { RichTextDoc } from '@kanbase/shared';

/** A rich text of plain paragraphs, as the editor writes it (tests). */
export function richDoc(...paragraphs: string[]): RichTextDoc {
  return {
    type: 'doc',
    content: paragraphs.map((text) => ({
      type: 'paragraph',
      content: [{ type: 'text', text }],
    })),
  };
}
