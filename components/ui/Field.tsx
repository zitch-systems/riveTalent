// Form fields: label, control, hint and error wired together for screen
// readers. Use with react-hook-form via {...register('name')}.
import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, type SelectHTMLAttributes, type LabelHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

// Borders use line-control (3:1 against the field fill in both themes, WCAG
// 1.4.11). Hover deepens to ink-4, focus turns primary with a clear 3px ring, and
// a disabled control falls back to the lighter line-strong.
export const controlClass = [
  'w-full rounded-md border border-line-control bg-surface text-[16px] text-ink shadow-xs md:text-[15px]',
  'placeholder:text-ink-4 transition-[border-color,box-shadow] duration-150',
  'hover:border-ink-4 focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/35',
  'disabled:cursor-not-allowed disabled:border-line-strong disabled:bg-surface-2 disabled:text-ink-4',
  'aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/30',
  'dark:bg-surface-2',
].join(' ');

// A caller's own text size has to hold at every width, so drop the md default.
function control(extra: string, className?: string) {
  const ownSize = /(^|\s)text-(\[\d|xs|sm|base|md|lg|\d?xl)/.test(className ?? '');
  return cn(ownSize ? controlClass.replace(' md:text-[15px]', '') : controlClass, extra, className);
}

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('mb-1.5 block text-[13px] font-semibold text-ink-2', className)} {...props} />;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={control('h-11 px-3.5', className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={control('min-h-[120px] px-3.5 py-3 leading-relaxed', className)} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, ...props }, ref) {
  return <select ref={ref} className={control('h-11 pl-3.5 pr-9', className)} {...props} />;
});

export function Field({ id, label, hint, error, children, className, optional }: {
  id: string; label?: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string; optional?: boolean;
}) {
  return (
    <div className={className}>
      {label && (
        <Label htmlFor={id}>
          {label}
          {optional && <span className="ml-1 font-normal text-ink-4">(optional)</span>}
        </Label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-[13px] font-medium text-danger-ink">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-ink-4">{hint}</p>
      ) : null}
    </div>
  );
}
