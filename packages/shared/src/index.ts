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

/**
 * Board icon keys, in the picker's order: the default, then 8 per theme
 * (work, creation, tech, commerce, personal). The front maps each key to a
 * drawing; the API only checks the key.
 */
// prettier-ignore
export const BOARD_ICONS = [
  'board',
  /* Travail */ 'briefcase', 'users', 'contract', 'receipt', 'chart', 'target', 'calendar', 'mail',
  /* Création */ 'camera', 'palette', 'pencil', 'video', 'music', 'mic', 'layout', 'type',
  /* Tech */ 'code', 'terminal', 'server', 'smartphone', 'globe', 'bug', 'database', 'lock',
  /* Commerce */ 'cart', 'store', 'package', 'card', 'tag', 'megaphone', 'handshake', 'coins',
  /* Perso */ 'home', 'plane', 'heart', 'dumbbell', 'book', 'graduation', 'sprout', 'gift',
] as const;
export type BoardIcon = (typeof BOARD_ICONS)[number];
export const DEFAULT_BOARD_ICON: BoardIcon = 'board';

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
  icon: BoardIcon;
  createdAt: string;
}

export interface List {
  id: string;
  boardId: string;
  title: string;
  position: number;
}

export interface Card {
  id: string;
  listId: string;
  title: string;
  description: string | null;
  priority: Priority;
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
  /** Omitted: `board`. */
  icon?: BoardIcon;
  /** Language of the default lists, at creation only. Omitted: `en`. */
  locale?: Locale;
}
export type UpdateBoardRequest = Partial<Omit<CreateBoardRequest, 'locale'>>;

export interface CreateListRequest {
  boardId: string;
  title: string;
  /** Omitted: the list is appended after the last one. */
  position?: number;
}
export type UpdateListRequest = Partial<Pick<List, 'title' | 'position'>>;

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
