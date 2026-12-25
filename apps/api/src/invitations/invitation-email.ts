import type { Locale } from '@kanbase/shared';
import { linkEmail, type LinkEmailTexts } from '../mail/link-email.js';

const INVITATION: Record<Locale, (inviter: string) => LinkEmailTexts> = {
  en: (inviter) => ({
    subject: 'You’re invited to a Kanbase board',
    hello: 'Hello,',
    intro: `${inviter} invites you to work together on a board in Kanbase.`,
    action: 'See the invitation',
    note: 'This link is valid for 7 days.',
    ignore: 'Don’t know this person? Ignore this email.',
  }),
  fr: (inviter) => ({
    subject: 'Vous êtes invité sur un tableau Kanbase',
    hello: 'Bonjour,',
    intro: `${inviter} vous invite à travailler ensemble sur un tableau Kanbase.`,
    action: 'Voir l’invitation',
    note: 'Ce lien est valable 7 jours.',
    ignore: 'Vous ne connaissez pas cette personne\u00a0? Ignorez cet email.',
  }),
};

/**
 * `inviter` is the owner's confirmed address. Neither their name nor the
 * board's title: free texts, which would let anyone send any message.
 */
export const invitationEmail = (
  to: string,
  locale: Locale,
  inviter: string,
  link: string,
) => linkEmail(to, locale, INVITATION[locale](inviter), link);
