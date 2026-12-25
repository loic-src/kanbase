import type { Locale } from '@kanbase/shared';
import { linkEmail, type LinkEmailTexts } from '../mail/link-email.js';

const WELCOME = {
  en: {
    subject: 'Welcome to Kanbase: confirm your address',
    hello: 'Hello,',
    intro:
      'Your Kanbase account is ready. All that is left is to confirm your email address.',
    action: 'Confirm my address',
    expiry: 'This link is valid for 24 hours.',
    ignore: 'Didn’t create an account? Ignore this email.',
  },
  fr: {
    subject: 'Bienvenue sur Kanbase : confirmez votre adresse',
    hello: 'Bonjour,',
    intro:
      'Votre compte Kanbase est prêt. Il ne reste qu’à confirmer votre adresse email.',
    action: 'Confirmer mon adresse',
    expiry: 'Ce lien est valable 24 heures.',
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

export const welcomeEmail = (to: string, locale: Locale, link: string) =>
  linkEmail(to, locale, WELCOME[locale], link);

export const confirmationEmail = (to: string, locale: Locale, link: string) =>
  linkEmail(to, locale, CONFIRM[locale], link);
