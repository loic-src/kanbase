import type { Locale } from '@kanbase/shared';
import { linkEmail, type LinkEmailTexts } from '../mail/link-email.js';

const WELCOME = {
  en: {
    subject: 'Welcome to Kanbase: confirm your address',
    hello: 'Hello,',
    intro:
      'Your Kanbase account is ready. All that is left is to confirm your email address.',
    action: 'Confirm my address',
    note: 'This link is valid for 24 hours.',
    ignore: 'Didn’t create an account? Ignore this email.',
  },
  fr: {
    subject: 'Bienvenue sur Kanbase : confirmez votre adresse',
    hello: 'Bonjour,',
    intro:
      'Votre compte Kanbase est prêt. Il ne reste qu’à confirmer votre adresse email.',
    action: 'Confirmer mon adresse',
    note: 'Ce lien est valable 24 heures.',
    ignore: 'Vous n’avez pas créé de compte\u00a0? Ignorez cet email.',
  },
} satisfies Record<Locale, LinkEmailTexts>;

const CONFIRM = {
  en: {
    ...WELCOME.en,
    subject: 'Confirm your email address',
    intro: 'Confirm that this is the address of your Kanbase account.',
    ignore: 'Didn’t ask for this? Ignore this email.',
  },
  fr: {
    ...WELCOME.fr,
    subject: 'Confirmez votre adresse email',
    intro:
      'Confirmez que cette adresse est bien celle de votre compte Kanbase.',
    ignore: 'Vous n’avez rien demandé\u00a0? Ignorez cet email.',
  },
} satisfies Record<Locale, LinkEmailTexts>;

/** To the current address: its owner may not be who asked for the change. */
const WARNING = {
  en: {
    subject: 'Your Kanbase email is about to change',
    hello: 'Hello,',
    intro:
      'Someone asked to change the email address of your Kanbase account. If it wasn’t you, reset your password now: it cancels the change and signs out every device.',
    action: 'Reset my password',
    note: 'You sign in with this address until the new one is confirmed.',
    ignore: 'Was it you? There is nothing to do.',
  },
  fr: {
    subject: 'L’email de votre compte Kanbase va changer',
    hello: 'Bonjour,',
    intro:
      'Un changement d’adresse email a été demandé pour votre compte Kanbase. Si ce n’est pas vous, réinitialisez votre mot de passe dès maintenant : cela annule le changement et déconnecte tous les appareils.',
    action: 'Réinitialiser mon mot de passe',
    note: 'Vous vous connectez avec cette adresse tant que la nouvelle n’est pas confirmée.',
    ignore: 'C’était vous\u00a0? Il n’y a rien à faire.',
  },
} satisfies Record<Locale, LinkEmailTexts>;

export const changeWarningEmail = (to: string, locale: Locale, link: string) =>
  linkEmail(to, locale, WARNING[locale], link);

export const welcomeEmail = (to: string, locale: Locale, link: string) =>
  linkEmail(to, locale, WELCOME[locale], link);

export const confirmationEmail = (to: string, locale: Locale, link: string) =>
  linkEmail(to, locale, CONFIRM[locale], link);
