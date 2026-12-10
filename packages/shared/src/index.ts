/**
 * Types shared between the web app and the API.
 * Dates are ISO 8601 strings: this is what goes over the wire as JSON.
 */

export const Priority = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
} as const;
export type Priority = (typeof Priority)[keyof typeof Priority];

/** The palette of lists and boards (vivid for a list, dark for a board). */
export const Color = {
  TURQUOISE: 'TURQUOISE',
  RED: 'RED',
  ORANGE: 'ORANGE',
  VIOLET: 'VIOLET',
  BLUE: 'BLUE',
  GREEN: 'GREEN',
  PINK: 'PINK',
  GRAY: 'GRAY',
} as const;
export type Color = (typeof Color)[keyof typeof Color];

/** The palette in its order: hue N of the design system is COLORS[N - 1]. */
export const COLORS: readonly Color[] = Object.values(Color);

/** The colour after this one, back to turquoise after gray. */
export function nextColor(color: Color): Color {
  return COLORS[(COLORS.indexOf(color) + 1) % COLORS.length];
}

/** The app's languages. */
export const LOCALES = ['fr', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
/** The language when none is asked for: by the browser (front) or on POST /boards (API). */
export const DEFAULT_LOCALE: Locale = 'en';

export interface User {
  id: string;
  email: string;
  /** Trimmed, 50 characters max. Empty for accounts created before names were asked. */
  firstName: string;
  /** Trimmed, 50 characters max. Empty for accounts created before names were asked. */
  lastName: string;
  createdAt: string;
}

export interface Board {
  id: string;
  title: string;
  /** Plain text, 280 characters max. */
  description: string | null;
  color: Color;
  createdAt: string;
}

export interface List {
  id: string;
  boardId: string;
  title: string;
  position: number;
  color: Color;
}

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

export interface Card {
  id: string;
  listId: string;
  title: string;
  /** Null when the card has none. */
  description: RichTextDoc | null;
  /** Optional: null when the card has none. */
  priority: Priority | null;
  dueDate: string | null;
  position: number;
  archived: boolean;
}

export interface ChecklistItem {
  id: string;
  cardId: string;
  text: string;
  done: boolean;
  position: number;
}

/** Full board returned by GET /boards/:id, ordered by position. */
export interface BoardDetail extends Board {
  lists: Array<
    List & {
      cards: Array<Card & { checklist: ChecklistItem[] }>;
    }
  >;
}

// Requests

export interface AuthCredentials {
  email: string;
  password: string;
}

/** POST /auth/register. Login only takes the credentials. */
export interface RegisterRequest extends AuthCredentials {
  firstName: string;
  lastName: string;
}

export interface CreateBoardRequest {
  title: string;
  /** Trimmed; blank or null means no description. */
  description?: string | null;
  /** Language of the default lists, at creation only. Omitted: `en`. */
  locale?: Locale;
  /** Omitted: the colour after the user's newest board's (turquoise for the first). */
  color?: Color;
}
export type UpdateBoardRequest = Partial<Omit<CreateBoardRequest, 'locale'>>;

export interface CreateListRequest {
  boardId: string;
  title: string;
  /** Omitted: the list is appended after the last one. */
  position?: number;
  /** Omitted: the colour after the last list's (turquoise when there is none). */
  color?: Color;
}
export type UpdateListRequest = Partial<
  Pick<List, 'title' | 'position' | 'color'>
>;

export interface CreateCardRequest {
  listId: string;
  title: string;
  /** Omitted: the card is appended at the bottom of the list. */
  position?: number;
}
export type UpdateCardRequest = Partial<
  Pick<
    Card,
    | 'listId'
    | 'title'
    | 'description'
    | 'priority'
    | 'dueDate'
    | 'position'
    | 'archived'
  >
>;

export interface CreateChecklistItemRequest {
  text: string;
  position?: number;
}
export type UpdateChecklistItemRequest = Partial<
  Pick<ChecklistItem, 'text' | 'done' | 'position'>
>;
