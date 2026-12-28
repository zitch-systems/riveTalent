import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The logo keeps turning on every page, so every area needs a way to stop it
// (WCAG 2.2.2): the public footer, the members' settings and the admin menu,
// which is a sidebar on a computer and a drop-down on a phone.
describe('the button that stops the turning logo', () => {
  it.each([
    ['components/layout/Footer.tsx', 1],
    ['app/(member)/profile/page.tsx', 1],
    ['app/admin/shell.tsx', 2],
  ])('is in %s (%i)', (file, buttons) => {
    expect(readFileSync(file, 'utf8').match(/on(Click|Select)=\{\(\) => setMotionOff\(/g)).toHaveLength(buttons);
  });
});
