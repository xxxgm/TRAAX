/** The invite email. The server sends it, and the owner page copies the same words. */
export const INVITE_SUBJECT = 'Your TRAAX beta invite';

const first = (name: string) => name.trim().split(/\s+/)[0] || 'there';

export function inviteText(name: string, link: string): string {
  return `Hi ${first(name)},

You're in. Thank you for wanting to test TRAAX.

Open this link on your phone and make your account:
${link}

The link works once and it is only for you. If something feels off while you train, just reply to this email and tell us.

See you inside,
TRAAX`;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The same words with a button. Mail apps often block pictures, so the page has none. */
export function inviteHtml(name: string, link: string): string {
  const p = 'margin:0 0 18px;font-size:17px;line-height:1.5;color:#000000';
  const url = esc(link);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${INVITE_SUBJECT}</title></head>
<body style="margin:0;padding:0;background:#ffffff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:36px 22px 44px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;text-align:left"><tr><td>
<p style="margin:0 0 34px;font-size:19px;font-weight:700;letter-spacing:4px;color:#000000">TRAAX</p>
<p style="${p}">Hi ${esc(first(name))},</p>
<p style="${p}">You're in. Thank you for wanting to test TRAAX.</p>
<p style="${p}">Open this link on your phone and make your account.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 16px"><tr><td style="border-radius:999px;background:#000000"><a href="${url}" style="display:inline-block;padding:16px 30px;font-size:17px;font-weight:700;color:#ffffff;text-decoration:none">Make my account</a></td></tr></table>
<p style="margin:0 0 30px;font-size:14px;line-height:1.5;color:#515154;word-break:break-all">Or paste this into your browser<br><a href="${url}" style="color:#000000">${url}</a></p>
<p style="${p}">The link works once and it is only for you. If something feels off while you train, just reply to this email and tell us.</p>
<p style="margin:0;font-size:17px;line-height:1.5;color:#000000">See you inside,<br>TRAAX</p>
</td></tr></table>
</td></tr></table>
</body></html>`;
}
