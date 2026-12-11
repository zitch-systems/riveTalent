// src/store/prefs.ts — persisted app preferences: whether onboarding has been
// seen, and the job-match alerts toggle (there is no application-status push
// sender, so there is no toggle for one). `hydrated` (runtime-only) flips true once the
// persisted values have loaded from AsyncStorage, so routing can wait for it.
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { persistentStorage } from '@/lib/persistent-storage';

interface PrefsState {
  hydrated: boolean;
  onboarded: boolean;
  alertsMatches: boolean;
  setOnboarded: (v: boolean) => void;
  setAlertsMatches: (v: boolean) => void;
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      hydrated: false,
      onboarded: false,
      alertsMatches: true,
      setOnboarded: (onboarded) => set({ onboarded }),
      setAlertsMatches: (alertsMatches) => set({ alertsMatches }),
    }),
    {
      name: 'rj44-prefs',
      storage: createJSONStorage(() => persistentStorage),
      // Persist only the data fields (not the runtime `hydrated` flag/actions).
      partialize: (s) => ({ onboarded: s.onboarded, alertsMatches: s.alertsMatches }),
      onRehydrateStorage: () => () => {
        usePrefs.setState({ hydrated: true });
      },
    },
  ),
);
