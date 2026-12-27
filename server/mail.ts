import nodemailer from 'nodemailer';
import { HttpError } from './http';

/**
 * Mail goes out through the Gmail account of TRAAX. TRAAX_MAIL_USER is its address and
 * TRAAX_MAIL_PASS an App Password made in the Google account, never the normal password.
 * TRAAX_MAIL_PORT points at a mail catcher on this computer and is only for tests.
 */
const user = () => (process.env.TRAAX_MAIL_USER ?? '').trim();
// Google shows an App Password in groups of four, with spaces that are not part of it
const pass = () => (process.env.TRAAX_MAIL_PASS ?? '').replace(/\s+/g, '');

export const mailReady = () => !!user() && !!pass();

export async function sendMail(m: { to: string; subject: string; text: string; html: string }): Promise<void> {
  if (!mailReady()) throw new HttpError(503, 'Email is not set up yet. Copy the message and send it yourself.');
  const test = Number(process.env.TRAAX_MAIL_PORT) || 0;
  const transport = nodemailer.createTransport({
    ...(test ? { host: '127.0.0.1', port: test, secure: false, ignoreTLS: true } : { host: 'smtp.gmail.com', port: 465, secure: true }),
    auth: { user: user(), pass: pass() },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  try {
    await transport.sendMail({ from: { name: 'TRAAX', address: user() }, to: { name: '', address: m.to }, subject: m.subject, text: m.text, html: m.html });
  } catch (e) {
    const err = e as { code?: string; responseCode?: number };
    console.error('[mail]', err.code, err.responseCode);
    if (err.code === 'EAUTH') throw new HttpError(502, 'Gmail did not accept the App Password. Check TRAAX_MAIL_USER and TRAAX_MAIL_PASS in Vercel.');
    if (err.code === 'EENVELOPE') throw new HttpError(502, 'Gmail refused this email. The address may be wrong, or the daily limit is reached.');
    throw new HttpError(502, 'The email may not have been sent. Check the Sent folder in Gmail, then try again.');
  } finally {
    transport.close();
  }
}
