// src/lib/account-data.ts — what the device keeps about the signed-in person
// outside the app store: search terms and notifications. A phone may be shared.
import { useNotifications } from '@/store/notifications';
import { useSavedSearches } from '@/store/saved-searches';
import { useSearchHistory } from '@/store/search';

export function clearAccountData(): void {
  useSearchHistory.getState().clear();
  useSavedSearches.getState().clear();
  useNotifications.getState().reset();
}

/** One signed-in person replacing another. The first restore at app start
 *  (nobody to somebody) is not one, or every launch would wipe the searches. */
export function isAccountSwitch(previousId: string | null, nextId: string | null): boolean {
  return Boolean(previousId && nextId && previousId !== nextId);
}
