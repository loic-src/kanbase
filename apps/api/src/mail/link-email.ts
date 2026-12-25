import type { Locale } from '@kanbase/shared';
import { LOGO } from './logo.js';
import type { Mail } from './mailer.js';

export interface LinkEmailTexts {
  subject: string;
  hello: string;
  intro: string;
  /** The button. */
  action: string;
  /** Under the button. */
  note: string;
  /** Last, muted. */
  ignore: string;
}

const ESCAPED: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (c) => ESCAPED[c]);

/**
 * An email with one button. Its texts never hold the account's name: anyone
 * can sign up with someone else's address, and would choose a text we send
 * them. Styles are inline and colors written here because email programs read
 * neither stylesheets nor the web's tokens; tables, because some ignore the
 * usual ways to center a block.
 */
export function linkEmail(
  to: string,
  locale: Locale,
  t: LinkEmailTexts,
  link: string,
): Mail {
  return {
    to,
    subject: t.subject,
    text: [t.hello, t.intro, `${t.action}\n${link}`, t.note, t.ignore].join(
      '\n\n',
    ),
    html: `<!doctype html>
<html lang="${locale}">
  <head><meta charset="utf-8"><title>${escapeHtml(t.subject)}</title></head>
  <body style="margin:0;padding:0;background:#f4f4f2">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f4f2">
      <tr>
        <td align="center" style="padding:32px 16px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:480px;border:1px solid #e0e0dc;border-radius:12px;background:#ffffff">
            <tr>
              <td align="left" style="padding:32px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;color:#17171c">
                <p style="margin:0 0 24px;font-size:22px;line-height:36px;font-weight:bold"><img src="cid:${LOGO.id}" width="36" height="36" alt="" style="vertical-align:middle;margin-right:10px"><span style="vertical-align:middle">Kanbase</span></p>
                <p style="margin:0 0 16px">${escapeHtml(t.hello)}</p>
                <p style="margin:0 0 24px">${escapeHtml(t.intro)}</p>
                <p style="margin:0 0 24px"><a href="${link}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#028190;color:#ffffff;font-weight:bold;text-decoration:none">${escapeHtml(t.action)}</a></p>
                <p style="margin:0 0 8px">${escapeHtml(t.note)}</p>
                <p style="margin:0;color:#5b5c63">${escapeHtml(t.ignore)}</p>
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
