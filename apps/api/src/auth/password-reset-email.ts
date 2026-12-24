import type { Locale } from '@kanbase/shared';
import type { Mail } from '../mail/mailer.js';

const TEXTS = {
  en: {
    subject: 'Reset your Kanbase password',
    intro:
      'Someone, probably you, asked to reset the password of your Kanbase account.',
    action: 'Choose a new password',
    expiry: 'This link works once, for one hour.',
    ignore:
      'If it was not you, ignore this email: your password stays the same.',
  },
  fr: {
    subject: 'Réinitialisez votre mot de passe Kanbase',
    intro:
      'Quelqu’un, sans doute vous, a demandé à réinitialiser le mot de passe de votre compte Kanbase.',
    action: 'Choisir un nouveau mot de passe',
    expiry: 'Ce lien fonctionne une seule fois, pendant une heure.',
    ignore:
      'Si ce n’est pas vous, ignorez cet email : votre mot de passe ne change pas.',
  },
} satisfies Record<Locale, Record<string, string>>;

/**
 * Never the account's name: anyone can sign up with someone else's address,
 * and would choose a text we send them. Styles are inline and colors written
 * here because email programs read neither stylesheets nor the web's tokens.
 */
export function passwordResetEmail(
  to: string,
  locale: Locale,
  link: string,
): Mail {
  const t = TEXTS[locale];
  return {
    to,
    subject: t.subject,
    text: [t.intro, `${t.action}\n${link}`, t.expiry, t.ignore].join('\n\n'),
    html: `<!doctype html>
<html lang="${locale}">
  <head><meta charset="utf-8"><title>${t.subject}</title></head>
  <body style="margin:0;padding:32px 16px;background:#f4f4f2;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;color:#17171c">
    <div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border:1px solid #e0e0dc;border-radius:12px">
      <p style="margin:0 0 24px;font-size:22px;font-weight:bold">Kanbase</p>
      <p style="margin:0 0 24px">${t.intro}</p>
      <p style="margin:0 0 24px"><a href="${link}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#028190;color:#ffffff;font-weight:bold;text-decoration:none">${t.action}</a></p>
      <p style="margin:0 0 8px">${t.expiry}</p>
      <p style="margin:0;color:#5b5c63">${t.ignore}</p>
    </div>
  </body>
</html>`,
  };
}
