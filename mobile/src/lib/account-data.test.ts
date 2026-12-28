jest.mock('@/lib/supabase', () => ({ isSupabaseConfigured: true }));
jest.mock('@/lib/persistent-storage', () => ({
  persistentStorage: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));
jest.mock('@/lib/notifications', () => ({
  fetchNotifications: jest.fn(),
  markNotificationRead: jest.fn(),
  markAllNotificationsRead: jest.fn(),
}));

import { clearAccountData, isAccountSwitch } from './account-data';
import { fetchNotifications, type AppNotification } from './notifications';
import { useNotifications } from '@/store/notifications';
import { useSavedSearches } from '@/store/saved-searches';
import { useSearchHistory } from '@/store/search';

const mockFetch = fetchNotifications as jest.MockedFunction<typeof fetchNotifications>;
const note: AppNotification = { id: 'n1', type: 'system', title: 't', body: null, jobId: null, read: false, createdAt: null };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  mockFetch.mockReset();
  clearAccountData();
});

describe('isAccountSwitch', () => {
  it('is true only when one signed-in person replaces another', () => {
    expect(isAccountSwitch('a', 'b')).toBe(true);
    expect(isAccountSwitch(null, 'a')).toBe(false); // restore at app start
    expect(isAccountSwitch('a', 'a')).toBe(false);
    expect(isAccountSwitch('a', null)).toBe(false);
  });
});

describe('clearAccountData', () => {
  it('removes search history, saved searches and notifications', () => {
    useSearchHistory.getState().add('react');
    useSavedSearches.getState().add({ query: 'react', category: 'All', type: 'Any', level: 'Any', sort: 'recent' });
    useNotifications.setState({ items: [note] });

    clearAccountData();

    expect(useSearchHistory.getState().recent).toEqual([]);
    expect(useSavedSearches.getState().items).toEqual([]);
    expect(useNotifications.getState().items).toEqual([]);
  });

  it('ignores a notifications request that answers after the clear', async () => {
    let answer!: (items: AppNotification[]) => void;
    mockFetch.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
    useNotifications.getState().load('a');

    clearAccountData();
    answer([note]);
    await flush();

    expect(useNotifications.getState().items).toEqual([]);
  });
});

describe('notifications load', () => {
  it('flags a failed request instead of passing it off as an empty inbox', async () => {
    mockFetch.mockRejectedValueOnce(new Error('offline'));
    useNotifications.getState().load('a');
    await flush();
    expect(useNotifications.getState()).toMatchObject({ error: true, loading: false, items: [] });

    mockFetch.mockResolvedValueOnce([note]);
    useNotifications.getState().load('a');
    await flush();
    expect(useNotifications.getState()).toMatchObject({ error: false, items: [note] });
  });
});
