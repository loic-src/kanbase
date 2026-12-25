import type { Locale } from '@kanbase/shared';
import { LOGO } from '../mail/logo.js';
import type { Mail } from '../mail/mailer.js';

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
} satisfies Record<Locale, Record<string, string>>;

/**
 * Never the account's name: anyone can sign up with someone else's address,
 * and would choose a text we send them. Styles are inline and colors written
 * here because email programs read neither stylesheets nor the web's tokens;
 * tables, because some ignore the usual ways to center a block.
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
    text: [t.hello, t.intro, `${t.action}\n${link}`, t.expiry, t.ignore].join(
      '\n\n',
    ),
    html: `<!doctype html>
<html lang="${locale}">
  <head><meta charset="utf-8"><title>${t.subject}</title></head>
  <body style="margin:0;padding:0;background:#f4f4f2">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f4f2">
      <tr>
        <td align="center" style="padding:32px 16px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:480px;border:1px solid #e0e0dc;border-radius:12px;background:#ffffff">
            <tr>
              <td align="left" style="padding:32px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;color:#17171c">
                <p style="margin:0 0 24px;font-size:22px;line-height:36px;font-weight:bold"><img src="cid:${LOGO.id}" width="36" height="36" alt="" style="vertical-align:middle;margin-right:10px"><span style="vertical-align:middle">Kanbase</span></p>
                <p style="margin:0 0 16px">${t.hello}</p>
                <p style="margin:0 0 24px">${t.intro}</p>
                <p style="margin:0 0 24px"><a href="${link}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#028190;color:#ffffff;font-weight:bold;text-decoration:none">${t.action}</a></p>
                <p style="margin:0 0 8px">${t.expiry}</p>
                <p style="margin:0;color:#5b5c63">${t.ignore}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
    images: [LOGO],
  };
}
