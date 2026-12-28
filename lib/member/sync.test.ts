import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore, useJobsStore } from '@/lib/store';
import type { Application, User } from '@/lib/types';
import { syncApplications, syncSavedJobs } from './sync';

const ADA = 'ada';
const BEN = 'ben';
const app = (id: string, jobId = `job-${id}`) => ({ id, jobId, appliedAt: '2026-12-01T00:00:00Z' }) as unknown as Application;
const member = (id: string) => ({ id, email: `${id}@example.com`, name: id, plan: 'free', role: 'user', joinedAt: '' }) as User;

/** A server that answers when told to. */
function server() {
  let answer!: (status: number, body?: unknown) => void;
  const reply = new Promise<Response>(resolve => {
    answer = (status, body = {}) => resolve(new Response(JSON.stringify(body), { status }));
  });
  const fetchMock = vi.fn(() => reply);
  vi.stubGlobal('fetch', fetchMock);
  return { answer, fetchMock };
}
const tick = () => new Promise(resolve => setTimeout(resolve));
const state = () => useJobsStore.getState();

beforeEach(() => {
  useJobsStore.setState({ ownerId: null, savedJobIds: [], closedSaves: [], applications: [], savedFilters: {} });
  useAuthStore.setState({ user: null });
});
afterEach(() => vi.unstubAllGlobals());

describe('loading a member’s lists', () => {
  it('replaces what the browser remembered with the server’s list', async () => {
    useJobsStore.setState({ ownerId: ADA, savedJobIds: ['a', 'gone-on-my-phone'] });
    const { answer } = server();
    const done = syncSavedJobs();
    answer(200, { userId: ADA, savedJobIds: ['a', 'b'], closed: [{ id: 'b', title: 'Closed job' }] });
    expect(await done).toBe('ok');
    expect(state().savedJobIds).toEqual(['a', 'b']);
    expect(state().closedSaves).toEqual([{ id: 'b', title: 'Closed job' }]);
  });

  it('keeps a save and an unsave made while the request ran', async () => {
    useJobsStore.setState({ ownerId: ADA, savedJobIds: ['a', 'b'] });
    const { answer } = server();
    const done = syncSavedJobs();
    await tick();
    state().toggleSave('new');
    state().toggleSave('b');
    answer(200, { userId: ADA, savedJobIds: ['a', 'b'] });
    await done;
    expect(state().savedJobIds).toEqual(['new', 'a']);
  });

  it('keeps an application sent while the request ran, once', async () => {
    useJobsStore.setState({ ownerId: ADA, applications: [app('old')] });
    const { answer } = server();
    const done = syncApplications();
    await tick();
    state().addApplication(app('sent'));
    state().addApplication(app('known'));
    answer(200, { userId: ADA, applications: [app('known'), app('older')] });
    await done;
    expect(state().applications.map(a => a.id)).toEqual(['sent', 'known', 'older']);
  });

  it('keeps a status changed while the request ran', async () => {
    useJobsStore.setState({ ownerId: ADA, applications: [{ ...app('1'), status: 'applied' }, { ...app('2'), status: 'applied' }] });
    const { answer } = server();
    const done = syncApplications();
    await tick();
    state().updateApplication('1', { status: 'interview' });
    answer(200, { userId: ADA, applications: [
      { ...app('1'), status: 'applied', jobTitle: 'From the server' },
      { ...app('2'), status: 'offer' },
    ] });
    await done;
    expect(state().applications).toMatchObject([
      { id: '1', status: 'interview', jobTitle: 'From the server' },
      { id: '2', status: 'offer' },
    ]);
  });

  it('never mixes in the last person’s lists', async () => {
    useJobsStore.setState({ ownerId: BEN, savedJobIds: ['bens'], applications: [app('bens')] });
    const { answer } = server();
    const done = syncSavedJobs();
    answer(200, { userId: ADA, savedJobIds: ['a'] });
    await done;
    expect(state()).toMatchObject({ ownerId: ADA, savedJobIds: ['a'], applications: [] });
  });

  it('changes nothing when the server fails', async () => {
    useJobsStore.setState({ ownerId: ADA, savedJobIds: ['a'], applications: [app('1')] });
    const { answer } = server();
    const done = Promise.all([syncSavedJobs(), syncApplications()]);
    answer(500);
    expect(await done).toEqual(['failed', 'failed']);
    expect(state().savedJobIds).toEqual(['a']);
    expect(state().applications).toHaveLength(1);
  });

  it('says when the person is signed out', async () => {
    const { answer } = server();
    const done = syncSavedJobs();
    answer(401);
    expect(await done).toBe('signed-out');
  });

  it('asks once when several parts of a page want the same list', async () => {
    const { answer, fetchMock } = server();
    const done = Promise.all([syncSavedJobs(), syncSavedJobs(), syncSavedJobs()]);
    answer(200, { userId: ADA, savedJobIds: [] });
    await done;
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('whose lists they are', () => {
  it('drops them when someone else signs in', () => {
    useAuthStore.getState().setUser(member(BEN));
    useJobsStore.setState({ savedJobIds: ['bens'], applications: [app('bens')] });
    useAuthStore.getState().setUser(member(ADA));
    expect(state()).toMatchObject({ ownerId: ADA, savedJobIds: [], applications: [] });
  });

  it('keeps them when the same person signs in again, or refreshes', () => {
    useAuthStore.getState().setUser(member(ADA));
    useJobsStore.setState({ savedJobIds: ['a'] });
    useAuthStore.getState().setUser(null); // the session looked gone for a moment
    useAuthStore.getState().setUser(member(ADA));
    expect(state().savedJobIds).toEqual(['a']);
  });

  it('trusts lists stored before owners were recorded only for the person signed in then', () => {
    useAuthStore.setState({ user: member(ADA) });
    useJobsStore.setState({ ownerId: null, savedJobIds: ['a'] });
    useAuthStore.getState().setUser(member(ADA));
    expect(state().savedJobIds).toEqual(['a']);

    useAuthStore.setState({ user: null });
    useJobsStore.setState({ ownerId: null, savedJobIds: ['whose?'] });
    useAuthStore.getState().setUser(member(ADA));
    expect(state().savedJobIds).toEqual([]);
  });
});
