'use client';
// In-app replacement for window.confirm / window.prompt in the admin console.
//
//   const reason = await confirmDialog({ title: 'Suspend 3 users?', input: { label: 'Reason', optional: true } });
//   if (reason === null) return;   // cancelled (button, Escape, backdrop or close)
//
// Resolves with the text typed into the optional input ('' when there is no
// input) once the admin confirms, or null when they back out. Rendered
// through the global modal root (components/ui/Modal.tsx), so it inherits the
// focus trap, Escape handling, scroll lock and focus return.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { modalService, ModalDescription, ModalTitle } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { IconBadge } from '@/components/ui/primitives';

export interface ConfirmOptions {
  title: string;
  description?: ReactNode;
  /** Extra detail under the description, e.g. a list of the changes. */
  details?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger: irreversible or destructive. warning: changes access or money. primary: neutral. */
  tone?: 'danger' | 'warning' | 'primary';
  /** Optional free-text field (replaces window.prompt). */
  input?: { label: string; placeholder?: string; optional?: boolean; maxLength?: number; multiline?: boolean };
  /** Type-to-confirm: the confirm button stays disabled until this exact text is typed. */
  requireText?: string;
}

function ConfirmBody({ opts, onSettle }: { opts: ConfirmOptions; onSettle: (value: string | null) => void }) {
  const { title, description, details, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'danger', input, requireText } = opts;
  const [value, setValue] = useState('');
  const [typed, setTyped] = useState('');
  const cancelRef = useRef<HTMLButtonElement>(null);
  const fieldRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The modal root can close us without going through our buttons (Escape,
  // backdrop click, the close button). Treat any unmount as "cancelled".
  // The settle is deferred one tick and cancelled on re-mount, so React's
  // development double-mount does not resolve the dialog early.
  useEffect(() => {
    if (dismissTimer.current) { clearTimeout(dismissTimer.current); dismissTimer.current = null; }
    return () => { dismissTimer.current = setTimeout(() => onSettle(null), 0); };
  }, [onSettle]);

  // The modal root focuses its panel after mount; move focus to the field (or
  // to Cancel, the safe default for destructive actions) on the next frame.
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (fieldRef.current) fieldRef.current.focus();
      else cancelRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const needsInput = !!input && !input.optional && !value.trim();
  const needsTyping = !!requireText && typed.trim() !== requireText;
  const blocked = needsInput || needsTyping;

  function submit() {
    if (blocked) return;
    onSettle(input ? value.trim() : '');
    modalService.close();
  }
  function cancel() {
    onSettle(null);
    modalService.close();
  }

  return (
    <form className="p-6 sm:p-7" onSubmit={e => { e.preventDefault(); submit(); }}>
      <div className="flex items-start gap-4 pr-10">
        <IconBadge tone={tone === 'primary' ? 'primary' : tone} className="hidden sm:inline-grid">
          {tone === 'primary' ? <Info /> : <AlertTriangle />}
        </IconBadge>
        <div className="min-w-0">
          <ModalTitle className="text-xl">{title}</ModalTitle>
          {description && <ModalDescription>{description}</ModalDescription>}
        </div>
      </div>

      {details && <div className="mt-4 text-sm text-ink-2">{details}</div>}

      {input && (
        <Field id="confirm-dialog-input" label={input.label} optional={input.optional} className="mt-5">
          {input.multiline ? (
            <Textarea id="confirm-dialog-input" ref={fieldRef} value={value} onChange={e => setValue(e.target.value)}
              placeholder={input.placeholder} maxLength={input.maxLength} rows={3} />
          ) : (
            <Input id="confirm-dialog-input" ref={fieldRef} value={value} onChange={e => setValue(e.target.value)}
              placeholder={input.placeholder} maxLength={input.maxLength} />
          )}
        </Field>
      )}

      {requireText && (
        <Field id="confirm-dialog-typed" label={<>Type <span className="font-mono font-bold text-ink">{requireText}</span> to confirm</>} className="mt-5">
          <Input id="confirm-dialog-typed" ref={input ? undefined : fieldRef} value={typed} onChange={e => setTyped(e.target.value)}
            autoComplete="off" spellCheck={false} />
        </Field>
      )}

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button ref={cancelRef} type="button" variant="secondary" onClick={cancel} className="w-full sm:w-auto">
          {cancelLabel}
        </Button>
        <Button type="submit" variant={tone === 'danger' ? 'danger' : 'primary'} disabled={blocked} className="w-full sm:w-auto">
          {confirmLabel}
        </Button>
      </div>
    </form>
  );
}

/** Opens an accessible confirmation dialog. Resolves with the input text ('' without an input) or null when cancelled. */
export function confirmDialog(opts: ConfirmOptions): Promise<string | null> {
  return new Promise(resolve => {
    let settled = false;
    const settle = (value: string | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    modalService.open(<ConfirmBody opts={opts} onSettle={settle} />);
  });
}
