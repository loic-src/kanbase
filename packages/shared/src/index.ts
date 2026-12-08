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
