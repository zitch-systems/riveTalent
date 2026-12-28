'use client';
// components/contact/ContactForm.tsx
//
// Form-only client island. The page shell (heading, description,
// "email us directly" footer) is now server-rendered.
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { Card, IconBadge, InlineAlert } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';

export function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');
  // Honeypot. Off-screen + aria-hidden + autocomplete=off so real users
  // never see or focus it; naive bots that auto-fill every form input
  // will populate it. Same pattern as /register.
  const [website, setWebsite] = useState('');

  // The success card and the form replace each other, which would drop focus
  // to <body>. Move it to the success heading after a send, and back to the
  // first field when the person chooses to send another message.
  const successHeadingRef = useRef<HTMLHeadingElement>(null);
  const refocusForm = useRef(false);
  useEffect(() => {
    if (status === 'success') {
      successHeadingRef.current?.focus();
    } else if (status === 'idle' && refocusForm.current) {
      refocusForm.current = false;
      document.getElementById('contact-name')?.focus();
    }
  }, [status]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Honeypot trip — silently pretend success and DON'T hit /api/contact.
    // Returning an error would teach the bot to retry without the
    // hidden field; the fake success makes it think the job is done.
    if (website) {
      setStatus('success');
      setForm({ name: '', email: '', subject: '', message: '' });
      return;
    }
    setStatus('sending');
    setError('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong. Please try again.');
        setStatus('error');
        return;
      }
      setStatus('success');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch {
      setError('Failed to send message. Please check your connection and try again.');
      setStatus('error');
    }
  }

  if (status === 'success') {
    return (
      <Card padding="lg" className="flex flex-col items-center py-12 text-center sm:py-16" role="status">
        <IconBadge tone="success" size="lg" className="h-14 w-14 rounded-full"><CheckCircle2 /></IconBadge>
        <h2 ref={successHeadingRef} tabIndex={-1} className="mt-5 text-xl font-extrabold tracking-[-0.02em] text-ink">Message sent!</h2>
        <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-ink-3">
          Thanks for reaching out. We&rsquo;ll get back to you soon.
        </p>
        <Button
          variant="secondary"
          size="md"
          className="mt-7"
          onClick={() => {
            refocusForm.current = true;
            setStatus('idle');
          }}
        >
          Send another message
        </Button>
      </Card>
    );
  }

  const sending = status === 'sending';

  return (
    // Flat on phones, so the fields get the full width; a card from sm up.
    <Card as="form" padding="none" onSubmit={handleSubmit} className="relative max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none sm:p-8">
      {/* Honeypot — off-screen, aria-hidden, tabIndex=-1. Real users
          never see or focus this; auto-fillers fill any
          <input name="website"> they encounter. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}>
        <label>Website (leave blank)
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={e => setWebsite(e.target.value)}
          />
        </label>
      </div>

      <div className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <Field id="contact-name" label="Name">
            <Input
              id="contact-name"
              type="text" name="name" value={form.name} onChange={handleChange} required
              placeholder="Your name"
              disabled={sending}
            />
          </Field>
          <Field id="contact-email" label="Email">
            <Input
              id="contact-email"
              type="email" name="email" value={form.email} onChange={handleChange} required
              placeholder="you@example.com"
              disabled={sending}
            />
          </Field>
        </div>

        <Field id="contact-subject" label="Subject" optional>
          <Input
            id="contact-subject"
            type="text" name="subject" value={form.subject} onChange={handleChange}
            placeholder="What's this about?"
            disabled={sending}
          />
        </Field>

        <Field id="contact-message" label="Message">
          <Textarea
            id="contact-message"
            name="message" value={form.message} onChange={handleChange} required
            rows={5}
            className="resize-y"
            placeholder="How can we help?"
            disabled={sending}
            maxLength={2000}
            aria-describedby="contact-message-count"
          />
          <p id="contact-message-count" className="mt-1.5 text-right text-xs text-ink-4 tabular">
            {form.message.length}/2000
          </p>
        </Field>

        {status === 'error' && (
          <InlineAlert tone="danger" icon={<AlertCircle />}>
            {error}
          </InlineAlert>
        )}

        <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-ink-4">All fields are required unless marked optional.</p>
          <Button type="submit" size="lg" loading={sending} className="w-full sm:w-auto">
            {sending ? 'Sending…' : 'Send message'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
