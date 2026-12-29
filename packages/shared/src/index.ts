import type { RichTextDoc } from './rich-text.js';

export * from './rich-text.js';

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

/** The color after this one, back to turquoise after gray. */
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
  /** Whether the user confirmed, by a link, that they receive its emails. */
  emailVerified: boolean;
  /**
   * The address that replaces `email` once confirmed by the link sent there;
   * null when no change is under way.
   */
  pendingEmail: string | null;
  /** Trimmed, 50 characters max. Empty for accounts created before names were asked. */
  firstName: string;
  /** Trimmed, 50 characters max. Empty for accounts created before names were asked. */
  lastName: string;
  createdAt: string;
}

/** What a user is on a board: its one owner, or one of its editors. */
export const BoardRole = {
  OWNER: 'OWNER',
  EDITOR: 'EDITOR',
} as const;
export type BoardRole = (typeof BoardRole)[keyof typeof BoardRole];

export interface Board {
  id: string;
  title: string;
  /** Plain text, 280 characters max. */
  description: string | null;
  color: Color;
  createdAt: string;
  /** The signed-in user's; missing from an API not updated yet. */
  role?: BoardRole;
  /** The owner first; missing from an API not updated yet. */
  members?: BoardMember[];
}

/** GET /boards/:id/members: the owner first, then the editors as they joined. */
export interface BoardMember {
  /** The user's id. */
  id: string;
  /** Empty for accounts created before names were asked. */
  firstName: string;
  /** Empty for accounts created before names were asked. */
  lastName: string;
  email: string;
  role: BoardRole;
}

/** The people on a board: its owner, its editors and those invited. */
export const BOARD_PEOPLE_MAX = 20;

/** Someone the owner invited, who has not answered; perhaps expired. */
export interface Invitation {
  id: string;
  email: string;
  createdAt: string;
  expiresAt: string;
}

/** GET /invitations: one sent to the user's confirmed address, still valid. */
export interface ReceivedInvitation {
  id: string;
  boardTitle: string;
  /** The owner's address. */
  invitedBy: string;
  expiresAt: string;
}

/** What the page of an emailed link shows. */
export interface InvitationLink {
  /** The address invited: only its account can accept. */
  email: string;
  boardTitle: string;
  /** The owner's address. */
  invitedBy: string;
  /** Already accepted: accepting again leads to the board. */
  joined: boolean;
}

/** The board an accepted invitation leads to. */
export interface JoinedBoard {
  boardId: string;
}

/** The `code` in the body of a refused invitation, for the 403s and 409s. */
export const InvitationRefusal = {
  /** 403: the owner must confirm their own address first. */
  EMAIL_NOT_CONFIRMED: 'EMAIL_NOT_CONFIRMED',
  /** 403: the link was sent to another address than the account's. */
  OTHER_ADDRESS: 'OTHER_ADDRESS',
  /** 409: the owner's address, or an editor's. */
  ALREADY_MEMBER: 'ALREADY_MEMBER',
  /** 409: already in the list, perhaps expired: resend it instead. */
  ALREADY_INVITED: 'ALREADY_INVITED',
  /** 409: BOARD_PEOPLE_MAX reached. */
  BOARD_FULL: 'BOARD_FULL',
} as const;
export type InvitationRefusal =
  (typeof InvitationRefusal)[keyof typeof InvitationRefusal];

export interface List {
  id: string;
  boardId: string;
  title: string;
  position: number;
  color: Color;
  /** Its cards are finished; missing from an API not updated yet. */
  done?: boolean;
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
  /** The people in charge of it, all on its board; missing from an API not updated yet. */
  assigneeIds?: string[];
}

/** GET /cards/due: a card to finish soon, or overdue, and where it is. */
export interface DueCard extends Pick<Card, 'id' | 'title' | 'priority'> {
  dueDate: string;
  list: Pick<List, 'title'> & {
    /** Missing from an API not updated yet. */
    color?: Color;
    board: Pick<Board, 'id' | 'title' | 'color'>;
  };
}

/** GET /cards/mine: a card the user has to do, and where it is. */
export interface Task extends Pick<
  Card,
  'id' | 'title' | 'priority' | 'dueDate'
> {
  list: Pick<List, 'title' | 'color'> & {
    board: Pick<Board, 'id' | 'title' | 'color'>;
  };
}

export interface ChecklistItem {
  id: string;
  cardId: string;
  text: string;
  done: boolean;
  position: number;
}

/**
 * GET /boards/:id/version. Every change to a board, or to what is in it,
 * raises it: a browser showing a lower one loads the board again.
 */
export interface BoardVersion {
  version: number;
}

/** Full board returned by GET /boards/:id, ordered by position. */
export interface BoardDetail extends Board {
  /** See BoardVersion; missing from an API not updated yet. */
  version?: number;
  /**
   * Others are on the board, or may be soon (an invitation waits): check its
   * version regularly. Missing from an API not updated yet.
   */
  live?: boolean;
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

/** PATCH /auth/me. */
export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
}

/**
 * PATCH /auth/email. A wrong current password answers 403. The new email waits
 * in `pendingEmail`, unless the current one was never confirmed: it is then
 * replaced at once. DELETE /auth/email/confirmation cancels a pending change.
 */
export interface ChangeEmailRequest {
  email: string;
  currentPassword: string;
}

/** PATCH /auth/password. A wrong current password answers 403. */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/**
 * POST /auth/forgot-password. Answers 202 whether or not the email has an
 * account.
 */
export interface ForgotPasswordRequest {
  email: string;
  /** Language of the email sent. */
  locale?: Locale;
}

/** POST /auth/email/confirm. A link replaced or expired answers 400. */
export interface ConfirmEmailRequest {
  /** From the link in the email. */
  token: string;
}

/** The address POST /auth/email/confirm has confirmed. */
export interface ConfirmedEmail {
  email: string;
}

/** POST /auth/reset-password. A link used, replaced or expired answers 400. */
export interface ResetPasswordRequest {
  /** From the link in the email. */
  token: string;
  password: string;
}

export interface CreateBoardRequest {
  title: string;
  /** Trimmed; blank or null means no description. */
  description?: string | null;
  /** Language of the default lists, at creation only. Omitted: `en`. */
  locale?: Locale;
  /** Omitted: the color after the user's newest board's (turquoise for the first). */
  color?: Color;
}
export type UpdateBoardRequest = Partial<Omit<CreateBoardRequest, 'locale'>>;

/** POST /boards/:id/invitations. */
export interface InviteRequest {
  email: string;
}

/**
 * POST /invitations/link, and its /accept and /decline. A link expired,
 * replaced, canceled or declined answers 400.
 */
export interface InvitationTokenRequest {
  /** From the link in the email. */
  token: string;
}

export interface CreateListRequest {
  boardId: string;
  title: string;
  /** Omitted: the list is appended after the last one. */
  position?: number;
  /** Omitted: the color after the last list's (turquoise when there is none). */
  color?: Color;
}
export type UpdateListRequest = Partial<
  Pick<List, 'title' | 'position' | 'color' | 'done'>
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
    | 'assigneeIds'
  >
>;

export interface CreateChecklistItemRequest {
  text: string;
  position?: number;
}
export type UpdateChecklistItemRequest = Partial<
  Pick<ChecklistItem, 'text' | 'done' | 'position'>
>;
