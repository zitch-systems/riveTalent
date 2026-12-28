import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { sendEmail } from '@/lib/email/send';
import { contactMessageEmail } from '@/lib/email/templates';
import { getIP } from '@/lib/rate-limit';
import { sharedRateLimit } from '@/lib/rate-limit-shared';
import { logError } from '@/lib/log';

const INBOX = process.env.CONTACT_EMAIL ?? 'hello@rivetalent.com';
const HOUR = 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  // Five messages an hour from one address, and 100 a day from everyone: a
  // script must not fill the inbox or use up the day's emails.
  const address = createHash('sha256').update(getIP(req)).digest('hex').slice(0, 32);
  let limit = await sharedRateLimit(`contact:${address}`, 5, HOUR);
  if (limit.success) limit = await sharedRateLimit('contact:all', 100, 24 * HOUR);
  if (!limit.success) {
    return NextResponse.json(
      { error: 'Too many messages for now. Please email hello@rivetalent.com instead.' },
      { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000))) } }
    );
  }

  try {
    const { name, email, subject, message } = await req.json();

    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Name, email and message are required.' }, { status: 400 });
    }

    // Cap the email at 254 chars (RFC 5321 SMTP envelope limit). A 2 MB
    // "email" address would pass the regex below and only fail upstream
    // at Resend — keep the bad-input rejection cheap here.
    const safeEmail   = String(email).replace(/[\r\n\t]/g, '').trim().slice(0, 254);
    const safeName    = String(name).replace(/[\r\n]/g, '').trim().slice(0, 100);
    const safeSubject = String(subject ?? '').replace(/[\r\n]/g, '').trim().slice(0, 200);
    const safeMessage = String(message);

    const emailRegex = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(safeEmail)) {
      return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 });
    }

    if (safeMessage.length > 2000) {
      return NextResponse.json({ error: 'Message is too long (max 2000 characters).' }, { status: 400 });
    }

    // contactMessageEmail() HTML-escapes every field before interpolating it
    // into the body — these values are public and submitter-controlled, so
    // name='<img src=x onerror=...>' would otherwise reach the owner's inbox
    // as active HTML. Most clients block <script>, but tracking pixels and
    // link spoofing still work. It also builds the subject as a header value
    // (tags and control characters stripped, not entity-escaped).
    const { subject: subjectLine, html } = contactMessageEmail({
      name:    safeName,
      email:   safeEmail,
      subject: safeSubject,
      message: safeMessage,
    });

    const sent = await sendEmail({
      to: INBOX,
      subject: subjectLine,
      html,
      replyTo: safeEmail,
    });

    if (!sent) {
      return NextResponse.json({ error: 'Failed to send message. Please try again.' }, { status: 500 });
    }

    // SECURITY: do NOT auto-reply to the submitter-supplied `safeEmail`.
    // The contact form is public and that address is unverified/attacker-
    // controlled, so sending a confirmation to it turned this endpoint into
    // a spam / email-bomb relay — an attacker could make us email arbitrary
    // victims (the per-IP cap is bypassable across IPs). The owner gets the
    // message above and replies via the Reply-To header; the on-page success
    // state is the user's confirmation.
    return NextResponse.json({ success: true });
  } catch (err: any) {
    logError({ event: 'contact.unhandled', error: err?.message ?? String(err) });
    return NextResponse.json({ error: 'Something went wrong.' }, { status: 500 });
  }
}
