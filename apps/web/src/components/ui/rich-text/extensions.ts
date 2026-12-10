import type { Extensions } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';

/**
 * What the rich text knows, in the editor and when shown: the toolbar's
 * styles and nothing else the API would refuse (no underline).
 */
export function richTextExtensions(): Extensions {
  return [
    StarterKit.configure({
      underline: false,
      link: {
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' },
      },
    }),
  ];
}
