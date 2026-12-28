import { expect, it } from 'vitest';
import { formatNaira } from './plan-display';

it.each([[299900, '₦2,999'], [29990, '₦299.90'], [0, '₦0'], [100005, '₦1,000.05']])('shows %s kobo as %s', (kobo, text) => {
  expect(formatNaira(kobo)).toBe(text);
});
