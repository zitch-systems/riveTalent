import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openApplyTab } from './apply-tab';

const assign = vi.fn();
const makeTab = () => ({
  opener: {} as unknown, closed: false, close: vi.fn(), location: { replace: vi.fn() },
  document: { title: '', body: { textContent: '', style: { cssText: '' } } },
});
let tab: ReturnType<typeof makeTab> | null;
const open = vi.fn(() => tab);

beforeEach(() => {
  tab = makeTab();
  open.mockClear();
  assign.mockClear();
  vi.stubGlobal('window', { open, location: { assign } });
});
afterEach(() => vi.unstubAllGlobals());

describe('openApplyTab', () => {
  it('opens the tab at once and sends it to the page later, with no way back to ours', () => {
    const t = openApplyTab();
    expect(open).toHaveBeenCalledTimes(1);
    expect(tab!.opener).toBeNull();
    expect(t.go('https://jobs.example.com/1')).toBe(true);
    expect(tab!.location.replace).toHaveBeenCalledWith('https://jobs.example.com/1');
    expect(assign).not.toHaveBeenCalled();
  });

  it('uses this page when the browser blocked the tab, or it was closed', () => {
    tab = null;
    openApplyTab().go('https://jobs.example.com/1');
    tab = makeTab();
    const t = openApplyTab();
    tab.closed = true;
    t.go('https://jobs.example.com/2');
    expect(assign.mock.calls).toEqual([['https://jobs.example.com/1'], ['https://jobs.example.com/2']]);
  });

  it('opens an email address without leaving an empty tab behind', () => {
    openApplyTab().go('mailto:jobs@example.com');
    expect(tab!.close).toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith('mailto:jobs@example.com');
  });

  it('closes the tab and opens nothing for an address we don’t open', () => {
    expect(openApplyTab().go('javascript:alert(1)')).toBe(false);
    expect(openApplyTab().go(undefined)).toBe(false);
    expect(tab!.close).toHaveBeenCalledTimes(2);
    expect(tab!.location.replace).not.toHaveBeenCalled();
  });
});
