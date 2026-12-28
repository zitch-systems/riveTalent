'use client';
// app/admin/broadcasts/page.tsx
//
// Admin composer for one-off broadcast emails. Pairs with
// /api/admin/broadcasts which handles the actual fan-out and audit
// row.
//
// Flow:
//   1. admin types subject + HTML body
//   2. picks audience: plan filter (all/free/daily/pro) + confirmed-
//      only toggle (default on)
//   3. "Send test to me" sends one copy to the admin's own address
//      so they can sanity-check rendering before the real fan-out
//   4. "Send broadcast" runs the real send after a confirmation that
//      shows the subject, audience and estimate
//
// The body is plain HTML — no markdown parser pulled in. We surface
// a quick preview iframe with the same string so the admin sees what
// they're shipping.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Send, Mail, Eye, AlertTriangle, CheckCircle, RefreshCw, ArrowLeft, Users } from 'lucide-react';
import { useUIStore } from '@/lib/store';
import { createClient } from '@/lib/supabase/client';
import { DAY_PASS_APPLICATIONS, PLAN_PRICE } from '@/lib/plan-display';
import { Container, InlineAlert, PageHeader } from '@/components/ui/primitives';
import { Button, Spinner } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { ChipButton, SectionCard, checkboxClass, planName } from '../_components/admin-ui';
import { confirmDialog } from '../_components/confirm';

// Mirrors MAX_RECIPIENTS in app/api/admin/broadcasts/route.ts (display only:
// the server enforces it and reports how many people it left out).
const MAX_RECIPIENTS = 2000;

// Placeholders are not filled in per recipient, so a send that contains one
// would mail "Hi {{NAME}}," to everyone. handleSend blocks it.
const NAME_PLACEHOLDER = /\{\{\s*NAME\s*\}\}/i;

// Plan wording comes from the billing config and the plan rules (never typed
// in): a Day Pass and Pro both unlock apply links and contact emails.
const TEMPLATES: Array<{ id: string; name: string; subject: string; body: string }> = [
  {
    id:      'blank',
    name:    'Blank',
    subject: '',
    body:    '<p>Hi there,</p>\n<p></p>\n<p>—</p>\n<p>The RiveTalent AI Team</p>',
  },
  {
    id:      'product_update',
    name:    'Product update',
    subject: 'New on RiveTalent AI — a few updates worth knowing',
    body:    '<h2 style="margin:0 0 16px;font-size:20px;color:#1e293b">What\'s new this week</h2>\n<p>Hi there,</p>\n<ul>\n  <li>Update one</li>\n  <li>Update two</li>\n</ul>\n<p>Browse the latest: <a href="https://www.rivetalent.com/jobs" style="color:#1d4ed8;font-weight:600">rivetalent.com/jobs</a></p>',
  },
  {
    id:      'plan_nudge',
    name:    'Upgrade nudge',
    subject: `Get direct apply links from ${PLAN_PRICE.dayPass}`,
    body:    '<h2 style="margin:0 0 16px;font-size:20px;color:#1e293b">Unlock apply links and contact emails</h2>\n<p>Hi there,</p>\n'
      + `<p>A Day Pass (${PLAN_PRICE.dayPass} for 24 hours, up to ${DAY_PASS_APPLICATIONS} applications, no auto-renew) or Pro (${PLAN_PRICE.pro}/month) shows the apply link and contact email on every listing. Pro also shows employer names and sends job alerts. Both include up to 20 AI CV reviews a day.</p>\n`
      + '<p><a href="https://www.rivetalent.com/pricing" style="display:inline-block;padding:10px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:6px;font-weight:600">See plans →</a></p>',
  },
];

type Plan = 'all' | 'free' | 'daily' | 'pro';

const audienceName = (p: Plan) => (p === 'all' ? 'All users' : planName(p));

interface SendResult { sent: number; failed: number; audience: number; leftOut: number; optedOut: number }

export default function BroadcastComposerPage() {
  const supabase = createClient();
  const { toast } = useUIStore();

  const [subject, setSubject] = useState('');
  const [body,    setBody]    = useState('');
  const [plan,    setPlan]    = useState<Plan>('all');
  const [onlyConfirmed, setOnlyConfirmed] = useState(true);
  const [templateId, setTemplateId] = useState('blank');
  const [adminEmail, setAdminEmail] = useState('');
  const [audienceCount, setAudienceCount] = useState<number | null>(null);
  const [audienceLoading, setAudienceLoading] = useState(false);

  const [sendingTest, setSendingTest] = useState(false);
  const [sendingReal, setSendingReal] = useState(false);
  const [lastResult,  setLastResult]  = useState<SendResult | null>(null);

  // Resolve the admin's own email up front so the "send test to me"
  // button has somewhere to send. Pulls from the live session, not
  // Zustand, so a typo in the persisted name doesn't matter.
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email) setAdminEmail(user.email);
    })();
  }, []);

  // Audience preview — refetch whenever the filter changes. We don't
  // actually need a dedicated count endpoint; the broadcasts POST
  // already counts before sending, and the audience filter is small
  // enough to ask the existing /api/admin/stats route for the
  // totals. Reuse it.
  const refreshAudience = useMemo(() => async () => {
    setAudienceLoading(true);
    try {
      const res = await fetch('/api/admin/stats', { cache: 'no-store' });
      const data = await res.json();
      const totals: Record<Plan, number> = {
        all:   Number(data.activeUsers ?? 0),
        free:  Math.max(0, Number(data.activeUsers ?? 0) - Number(data.pro ?? 0) - Number(data.daily ?? 0)),
        daily: Number(data.daily ?? 0),
        pro:   Number(data.pro ?? 0),
      };
      setAudienceCount(totals[plan] ?? 0);
    } catch {
      setAudienceCount(null);
    } finally {
      setAudienceLoading(false);
    }
  }, [plan]);

  useEffect(() => { refreshAudience(); }, [refreshAudience]);

  function applyTemplate(id: string) {
    setTemplateId(id);
    const t = TEMPLATES.find(x => x.id === id);
    if (!t) return;
    setSubject(t.subject);
    setBody(t.body);
  }

  async function handleTest() {
    if (sendingTest || sendingReal) return;
    if (!subject.trim() || !body.trim()) { toast('Subject and body required', 'error'); return; }
    if (!adminEmail) { toast('No admin email resolved — refresh the page.', 'error'); return; }
    setSendingTest(true);
    try {
      const res = await fetch('/api/admin/broadcasts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, html: body, plan, onlyConfirmed, testTo: adminEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Test send failed');
      toast(`Test email sent to ${data.sentTo}`, 'success', 5000);
    } catch (err: any) {
      toast(err?.message ?? 'Test send failed', 'error', 5000);
    } finally {
      setSendingTest(false);
    }
  }

  async function handleSend() {
    if (sendingReal || sendingTest) return;
    if (!subject.trim() || !body.trim()) { toast('Subject and body required', 'error'); return; }
    if (NAME_PLACEHOLDER.test(subject) || NAME_PLACEHOLDER.test(body)) {
      toast('Remove {{NAME}} first: placeholders are sent as written, not replaced with each person’s name.', 'error', 7000);
      return;
    }
    // The count is a plan total from /api/admin/stats: the server also drops
    // opt-outs, suspended accounts, bounced or complained addresses (and
    // unconfirmed ones when that filter is on) and caps the send, so it is
    // shown as an estimate, never as the recipient count.
    const estimate = audienceCount === null
      ? 'The audience size could not be estimated.'
      : `About ${audienceCount.toLocaleString()} user${audienceCount === 1 ? '' : 's'} before ${onlyConfirmed ? 'the confirmed-only filter, ' : ''}opt-outs and undeliverable addresses.`;
    const ok = await confirmDialog({
      title: 'Send this broadcast?',
      description: 'Emails go out straight away and can’t be recalled. Send a test to yourself first if you haven’t.',
      details: (
        <div className="space-y-1.5">
          <p><span className="font-semibold text-ink">Subject:</span> {subject.trim()}</p>
          <p>
            <span className="font-semibold text-ink">Audience:</span> {audienceName(plan)},{' '}
            {onlyConfirmed ? 'confirmed emails only' : 'confirmed and unconfirmed emails'}
          </p>
          <p>{estimate} A broadcast reaches at most {MAX_RECIPIENTS.toLocaleString()} people.</p>
        </div>
      ),
      confirmLabel: 'Send broadcast',
      tone: 'warning',
    });
    if (ok === null) return;

    setSendingReal(true);
    setLastResult(null);
    try {
      const res = await fetch('/api/admin/broadcasts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, html: body, plan, onlyConfirmed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Broadcast failed');
      if (data.reason === 'no_recipients') {
        toast('No recipients matched the filter.', 'info', 5000);
        setLastResult({ sent: 0, failed: 0, audience: 0, leftOut: 0, optedOut: 0 });
      } else {
        setLastResult({
          sent: data.sent ?? 0, failed: data.failed ?? 0, audience: data.audience_count ?? 0,
          leftOut: data.left_out ?? 0, optedOut: data.opted_out ?? 0,
        });
        toast(`Sent to ${data.sent} of ${data.audience_count}${data.failed ? ` (${data.failed} failed)` : ''}`,
          data.failed ? 'error' : 'success', 6000);
      }
    } catch (err: any) {
      toast(err?.message ?? 'Broadcast failed', 'error', 6000);
    } finally {
      setSendingReal(false);
    }
  }

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader title="Broadcast email" description="Send a one-off email to a slice of registered users." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Composer column */}
        <div className="min-w-0 space-y-6">
          <SectionCard title="Compose" icon={<Mail />} iconTone="primary">
            <div className="space-y-4">
              <Field id="broadcast-template" label="Template"
                hint={<>No personalisation yet: <code className="rounded bg-surface-2 px-1 font-mono text-[12px] text-ink-2">{'{{NAME}}'}</code> would go out as written, so a send that contains it is blocked.</>}>
                <Select id="broadcast-template" value={templateId} onChange={e => applyTemplate(e.target.value)}
                  aria-describedby="broadcast-template-hint">
                  {TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </Select>
              </Field>

              <div>
                <Field id="broadcast-subject" label="Subject">
                  <Input id="broadcast-subject" value={subject} onChange={e => setSubject(e.target.value)}
                    placeholder="Email subject" maxLength={200} />
                </Field>
                <p className="mt-1 text-right text-xs text-ink-4 tabular">{subject.length}/200</p>
              </div>

              <div>
                <Field id="broadcast-body" label="HTML body">
                  <Textarea id="broadcast-body" value={body} onChange={e => setBody(e.target.value)}
                    placeholder="<p>Hi there,</p>"
                    rows={12} maxLength={50_000}
                    className="min-h-[180px] resize-y font-mono md:text-[13px]" />
                </Field>
                <p className="mt-1 text-right text-xs text-ink-4 tabular">{body.length}/50,000</p>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Audience" icon={<Users />}>
            <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Audience plan">
              {(['all', 'free', 'daily', 'pro'] as Plan[]).map(p => (
                <ChipButton key={p} active={plan === p} onClick={() => setPlan(p)}>
                  {audienceName(p)}
                </ChipButton>
              ))}
            </div>
            <label className="mb-3 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-ink-2 md:min-h-0">
              <input type="checkbox" checked={onlyConfirmed} onChange={e => setOnlyConfirmed(e.target.checked)}
                className={checkboxClass} />
              Only confirmed emails
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-2 px-3 py-2 text-[13px]">
              <span className="text-ink-3" aria-live="polite">
                {audienceLoading
                  ? <span className="inline-flex items-center gap-1.5"><Spinner className="h-3.5 w-3.5" /> Counting…</span>
                  : audienceCount === null
                    ? 'Audience size unknown'
                    : <>≈ <strong className="tabular text-ink">{audienceCount.toLocaleString()}</strong> user{audienceCount === 1 ? '' : 's'} before {onlyConfirmed ? 'the confirmed-only filter, ' : ''}opt-outs and undeliverable addresses</>}
              </span>
              <Button variant="ghost" size="sm" onClick={refreshAudience} className="h-11 md:h-8">
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
              </Button>
            </div>
            <p className="mt-2 text-[13px] text-ink-3">One broadcast reaches at most {MAX_RECIPIENTS.toLocaleString()} people.</p>
          </SectionCard>

          <SectionCard title="Send">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="secondary" onClick={handleTest} disabled={sendingTest || sendingReal || !adminEmail}
                loading={sendingTest} className="min-w-0 sm:flex-1">
                {!sendingTest && <Mail className="h-4 w-4" aria-hidden="true" />}
                <span className="truncate">Send test to {adminEmail || 'me'}</span>
              </Button>
              <Button onClick={handleSend} disabled={sendingTest || sendingReal} loading={sendingReal} className="sm:flex-1">
                {!sendingReal && <Send className="h-4 w-4" aria-hidden="true" />}
                Send broadcast
              </Button>
            </div>
            {lastResult && (
              <InlineAlert
                tone={lastResult.failed > 0 || lastResult.leftOut > 0 ? 'warning' : 'success'}
                icon={lastResult.failed > 0 || lastResult.leftOut > 0 ? <AlertTriangle /> : <CheckCircle />}
                className="mt-4"
              >
                <p>
                  Sent <strong>{lastResult.sent}</strong> of <strong>{lastResult.audience}</strong>
                  {lastResult.failed > 0 && <>, <strong>{lastResult.failed}</strong> failed</>}.
                </p>
                {lastResult.leftOut > 0 && (
                  <p className="mt-1">
                    One broadcast reaches at most {MAX_RECIPIENTS.toLocaleString()} people: <strong className="tabular">{lastResult.leftOut.toLocaleString()}</strong> more did not get this email.
                  </p>
                )}
                {lastResult.optedOut > 0 && (
                  <p className="mt-1">
                    <strong className="tabular">{lastResult.optedOut}</strong> opted out of marketing emails and {lastResult.optedOut === 1 ? 'was' : 'were'} skipped.
                  </p>
                )}
              </InlineAlert>
            )}
          </SectionCard>
        </div>

        {/* Preview column */}
        <div className="min-w-0">
          <SectionCard title="Preview" icon={<Eye />} className="lg:sticky lg:top-20" bodyClassName="p-0">
            <div className="border-b border-line bg-surface-2 px-4 py-2.5 sm:px-5">
              <p className="text-xs font-medium text-ink-4">Subject</p>
              <p className="truncate text-sm font-semibold text-ink">{subject || '— empty —'}</p>
            </div>
            {/* The preview is an email canvas: always white, like a mail client. */}
            <iframe
              title="broadcast preview"
              srcDoc={`<!doctype html><html><body style="font-family:system-ui,-apple-system,sans-serif;padding:24px;color:#1c1917;background:#fff;line-height:1.6;">${body || '<p style="color:#94a3b8">Preview will render here as you type.</p>'}</body></html>`}
              sandbox=""
              className="block w-full rounded-b-lg bg-white"
              style={{ minHeight: 500, border: 'none' }}
            />
          </SectionCard>
        </div>
      </div>

      <p className="mt-6 text-center">
        <Link href="/admin" className="inline-flex h-11 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-ink-3 transition-colors hover:text-ink md:h-8">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to admin overview
        </Link>
      </p>
    </Container>
  );
}
