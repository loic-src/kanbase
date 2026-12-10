'use client';

import { richTextPlainText, type RichTextDoc } from '@kanbase/shared';
import type { Editor } from '@tiptap/core';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import {
  Bold,
  Code,
  Heading3,
  Italic,
  Link,
  List,
  ListOrdered,
  Quote,
  Strikethrough,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../../../lib/utils';
import { EditorFrame } from './editor-frame';
import { richTextExtensions } from './extensions';
import { LinkPopover } from './link-popover';
import { richTextClasses } from './rich-text';

export type RichTextHandle = {
  /** The document, or null when it has no text. */
  getDoc(): RichTextDoc | null;
  focus(): void;
};

type Tool = {
  name:
    | 'bold'
    | 'italic'
    | 'strike'
    | 'heading'
    | 'bulletList'
    | 'orderedList'
    | 'quote'
    | 'code';
  icon: LucideIcon;
  run: (editor: Editor) => void;
};

// The design system's order, in groups.
const TOOLS: Tool[][] = [
  [
    {
      name: 'bold',
      icon: Bold,
      run: (e) => e.chain().focus().toggleBold().run(),
    },
    {
      name: 'italic',
      icon: Italic,
      run: (e) => e.chain().focus().toggleItalic().run(),
    },
    {
      name: 'strike',
      icon: Strikethrough,
      run: (e) => e.chain().focus().toggleStrike().run(),
    },
  ],
  [
    {
      name: 'heading',
      icon: Heading3,
      run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      name: 'bulletList',
      icon: List,
      run: (e) => e.chain().focus().toggleBulletList().run(),
    },
    {
      name: 'orderedList',
      icon: ListOrdered,
      run: (e) => e.chain().focus().toggleOrderedList().run(),
    },
    {
      name: 'quote',
      icon: Quote,
      run: (e) => e.chain().focus().toggleBlockquote().run(),
    },
  ],
  [
    {
      name: 'code',
      icon: Code,
      run: (e) => e.chain().focus().toggleCode().run(),
    },
  ],
];

const toolClass = cn(
  'inline-flex size-7.5 cursor-pointer items-center justify-center rounded-sm border-0 bg-transparent text-ink-muted',
  'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand',
  'not-disabled:hover:bg-column not-disabled:hover:text-ink',
  'aria-pressed:bg-column aria-pressed:text-brand-text',
  'disabled:cursor-default disabled:opacity-50',
  '[&_svg]:size-4',
);

// The text as it will show (Tiptap renders headings at their own level).
const areaClass = cn(
  richTextClasses,
  'min-h-45 px-3.5 py-3 outline-hidden',
  '[&_:is(h1,h2,h3,h4,h5,h6)]:mt-4 [&_:is(h1,h2,h3,h4,h5,h6)]:mb-1.5 [&_:is(h1,h2,h3,h4,h5,h6)]:text-[15px]/5 [&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
  // Tiptap wraps list items in paragraphs: tight, as shown.
  '[&_li>p]:mb-0',
);

/**
 * The document as stored: without the empty paragraphs Tiptap keeps at the
 * end (so the cursor can leave a list), null when it has no text.
 */
function withoutTrailingBlanks(doc: RichTextDoc): RichTextDoc | null {
  if (!richTextPlainText(doc).trim()) return null;
  const content = [...(doc.content ?? [])];
  while (content.at(-1)?.type === 'paragraph' && !content.at(-1)?.content)
    content.pop();
  return { ...doc, content };
}

/**
 * Design system kb-editor, Texte mode: the text as it will show, with its
 * toolbar (Gras, Italique, Barré | Titre, listes, Citation | Code, Lien),
 * read from and given back as a document (Tiptap JSON). Ctrl/Cmd + B, I, K; `- `, `1. `,
 * `### ` at the start of a line. `onKeyDown` sees the other keys first
 * (true: handled).
 */
export function RichTextEditor({
  initialDoc,
  labelledBy,
  readOnly = false,
  onReady,
  onKeyDown,
}: {
  initialDoc: RichTextDoc | null;
  labelledBy: string;
  readOnly?: boolean;
  onReady?: (handle: RichTextHandle) => void;
  onKeyDown?: (event: KeyboardEvent) => boolean;
}) {
  const t = useTranslations('RichText');
  const [linkOpen, setLinkOpen] = useState(false);
  const keyHandler = useRef(onKeyDown);
  useEffect(() => {
    keyHandler.current = onKeyDown;
  });

  const editor = useEditor({
    extensions: richTextExtensions(),
    content: initialDoc,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelledBy,
        // Escape here belongs to the editing, not to the modal.
        'data-own-escape': '',
        class: areaClass,
      },
      handleKeyDown: (_view, event) => {
        if (event.key === 'k' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          setLinkOpen(true);
          return true;
        }
        return keyHandler.current?.(event) ?? false;
      },
    },
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e && {
        bold: e.isActive('bold'),
        italic: e.isActive('italic'),
        strike: e.isActive('strike'),
        heading: e.isActive('heading'),
        bulletList: e.isActive('bulletList'),
        orderedList: e.isActive('orderedList'),
        quote: e.isActive('blockquote'),
        code: e.isActive('code') || e.isActive('codeBlock'),
        link: e.isActive('link'),
        href: (e.getAttributes('link').href as string | undefined) ?? '',
      },
  });

  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [editor, readOnly]);

  const ready = useRef(onReady);
  useEffect(() => {
    if (!editor) return;
    ready.current?.({
      getDoc: () => withoutTrailingBlanks(editor.getJSON() as RichTextDoc),
      focus: () => editor.commands.focus(),
    });
  }, [editor]);

  const applyLink = (href: string | null) => {
    if (!editor) return;
    const chain = editor.chain().focus().extendMarkRange('link');
    if (href === null) chain.unsetLink().run();
    else if (editor.state.selection.empty && !editor.isActive('link'))
      chain
        .insertContent({
          type: 'text',
          text: href,
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run();
    else chain.setLink({ href }).run();
  };

  return (
    <EditorFrame
      bar={
        <div
          role="toolbar"
          aria-label={t('toolbar')}
          className="flex flex-wrap items-center gap-0.5 max-sm:gap-0"
        >
          {TOOLS.map((group, index) => (
            <div key={index} className="flex items-center gap-0.5">
              {index > 0 && (
                <span
                  aria-hidden
                  className="mx-1 h-5 w-px bg-line max-sm:hidden"
                />
              )}
              {group.map(({ name, icon: Icon, run }) => (
                <button
                  key={name}
                  type="button"
                  aria-label={t(name)}
                  aria-pressed={state?.[name] ?? false}
                  disabled={!editor || readOnly}
                  // Keep the selection in the text.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => editor && run(editor)}
                  className={toolClass}
                >
                  <Icon aria-hidden strokeWidth={1.75} />
                </button>
              ))}
            </div>
          ))}
          <span aria-hidden className="mx-1 h-5 w-px bg-line max-sm:hidden" />
          <LinkPopover
            open={linkOpen}
            onOpenChange={setLinkOpen}
            currentHref={state?.href ?? ''}
            onApply={applyLink}
            onClosed={() => editor?.commands.focus()}
          >
            <button
              type="button"
              aria-label={t('link')}
              aria-pressed={state?.link ?? false}
              disabled={!editor || readOnly}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setLinkOpen(true)}
              className={toolClass}
            >
              <Link aria-hidden strokeWidth={1.75} />
            </button>
          </LinkPopover>
        </div>
      }
    >
      <EditorContent editor={editor} />
    </EditorFrame>
  );
}
