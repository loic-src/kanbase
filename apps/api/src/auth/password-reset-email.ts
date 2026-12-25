import type { Locale } from '@kanbase/shared';
import { linkEmail, type LinkEmailTexts } from '../mail/link-email.js';

const TEXTS = {
  en: {
    subject: 'Reset your Kanbase password',
    hello: 'Hello,',
    intro:
      'You asked to reset the password of your Kanbase account. Follow the link below to choose a new one.',
    action: 'Choose a new password',
    expiry: 'This link is valid for one hour and can be used only once.',
    ignore:
      'Didn’t ask for this? Ignore this email: your password won’t change.',
  },
  fr: {
    subject: 'Réinitialisez votre mot de passe Kanbase',
    hello: 'Bonjour,',
    intro:
      'Vous avez demandé à réinitialiser le mot de passe de votre compte Kanbase. Suivez le lien ci-dessous pour en choisir un nouveau.',
    action: 'Choisir un nouveau mot de passe',
    expiry:
      'Ce lien est valable une heure et ne peut servir qu’une seule fois.',
    ignore:
      'Vous n’avez rien demandé ? Ignorez cet email : votre mot de passe ne changera pas.',
  },
} satisfies Record<Locale, LinkEmailTexts>;

export const passwordResetEmail = (to: string, locale: Locale, link: string) =>
  linkEmail(to, locale, TEXTS[locale], link);
