import { test, expect } from 'vitest';
import { cn } from '@/lib/utils';
test('cn keeps custom sizes apart from colours', () => {
  expect(cn('text-display-2 text-ink')).toBe('text-display-2 text-ink');
  expect(cn('text-fluid-lead text-ink-2')).toBe('text-fluid-lead text-ink-2');
  expect(cn('shadow-card shadow-raised')).toBe('shadow-raised');
  expect(cn('text-display-1 text-display-2')).toBe('text-display-2');
  expect(cn('p-2 p-4')).toBe('p-4');
});
