import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleProfile } from '@/lib/test/rive';
import { forgetRive, NOTHING_YET, readRive, rememberRive, watchRive } from './store';

const saved = new Map<string, string>();
beforeEach(() => {
  saved.clear();
  vi.stubGlobal('window', { localStorage: { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => { saved.set(k, v); }, removeItem: (k: string) => { saved.delete(k); } } });
});
afterEach(() => vi.unstubAllGlobals());

describe('what Rive AI remembers', () => {
  it('keeps each member apart', () => {
    rememberRive('u1', { profile: sampleProfile() });
    expect(readRive('u1').profile?.name).toBe(sampleProfile().name);
    expect(readRive('u2')).toBe(NOTHING_YET);
    expect([...saved.keys()]).toEqual(['rj44-rive:u1']);
  });
  it('adds to what is there and tells the page', () => {
    const told = vi.fn();
    const stop = watchRive(told);
    rememberRive('u1', { profile: sampleProfile() });
    rememberRive('u1', { matches: [] });
    expect(readRive('u1')).toMatchObject({ matches: [], profile: { country: 'Nigeria' } });
    expect(readRive('u1')).toBe(readRive('u1'));
    stop();
    rememberRive('u1', { matches: null });
    expect(told).toHaveBeenCalledTimes(2);
  });
  it('starts again when the stored text is damaged or has no usable CV', () => {
    saved.set('rj44-rive:u7', '{nope');
    expect(readRive('u7')).toBe(NOTHING_YET);
    saved.set('rj44-rive:u8', JSON.stringify({ profile: { name: 'x' }, matches: 'many' }));
    expect(readRive('u8')).toEqual(NOTHING_YET);
  });
  it('does not undo what another tab saved in the meantime', () => {
    rememberRive('u3', { profile: sampleProfile() });
    const interview = { job: { from: 'text' }, label: 'Lead', turns: [], next: null, report: null };
    saved.set('rj44-rive:u3', JSON.stringify({ ...JSON.parse(saved.get('rj44-rive:u3')!), interview }));
    rememberRive('u3', { matches: [] });
    expect(JSON.parse(saved.get('rj44-rive:u3')!)).toMatchObject({ interview: { label: 'Lead' }, matches: [], profile: { country: 'Nigeria' } });
    expect(readRive('u3').interview?.label).toBe('Lead');
  });
  it('shows what another tab saved', () => {
    const listeners: ((e: any) => void)[] = [];
    Object.assign(window, { addEventListener: (_: string, tell: any) => listeners.push(tell), removeEventListener: () => {} });
    const told = vi.fn();
    const stop = watchRive(told);
    rememberRive('u4', { matches: [] });
    saved.set('rj44-rive:u4', JSON.stringify({ profile: sampleProfile() }));
    listeners.forEach(tell => tell({ key: 'rj44-rive:u4' }));
    expect(readRive('u4')).toMatchObject({ matches: null, profile: { country: 'Nigeria' } });
    expect(told).toHaveBeenCalledTimes(2);
    stop();
  });
  it('forgets everything when the member removes their CV', () => {
    rememberRive('u5', { profile: sampleProfile(), matches: [] });
    const told = vi.fn();
    const stop = watchRive(told);
    forgetRive('u5');
    expect(readRive('u5')).toBe(NOTHING_YET);
    expect(saved.has('rj44-rive:u5')).toBe(false);
    expect(told).toHaveBeenCalledOnce();
    stop();
  });
  it('still works on this page when storage is full', () => {
    vi.stubGlobal('window', { localStorage: { getItem: () => null, setItem: () => { throw new Error('full'); } } });
    rememberRive('u9', { profile: sampleProfile() });
    expect(readRive('u9').profile).not.toBeNull();
  });
});
