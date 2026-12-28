// src/lib/push.ts — push-notification registration + tap routing (job alerts).
//
// Client side: request permission, get the Expo push token, claim it in
// `device_push_tokens` (migration_v37 + the claim_push_token RPC from v82), drop
// it when match alerts are switched off or the user signs out (lib/push-token),
// and route to the job when a notification is tapped. The sender is the
// send-job-alerts edge function.
//
// Note: remote push needs a Dev Client / production build (not Expo Go) and an
// EAS projectId (extra.eas.projectId, written by `eas init`). All paths here
// fail soft, so the app is unaffected when those aren't present.
import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { isSupabaseConfigured, supabase } from './supabase';
import { persistentStorage } from './persistent-storage';
import { captureError } from './sentry';
import {
  pushSyncAction,
  registerDeviceToken,
  removeTokensOnSignOut,
  unregisterDeviceToken,
  type PushTokenDb,
  type TokenMemory,
} from './push-token';
import { useAppStore } from '@/store/app';
import { usePrefs } from '@/store/prefs';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * This device's Expo push token. With `prompt` false it never shows the system
 * permission dialog (used to find the token when switching alerts off).
 */
async function getDevicePushToken(prompt: boolean): Promise<string | null> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null; // native only
  if (!Device.isDevice) return null; // simulators can't receive a push token

  const existing = await Notifications.getPermissionsAsync();
  if (!existing.granted && !prompt) return null;
  const status = existing.granted ? 'granted' : (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Job alerts',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) return null; // Expo push tokens require an EAS project

  try {
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data;
  } catch (e) {
    captureError(e, { scope: 'push-token' });
    return null; // e.g. Expo Go (remote push unsupported)
  }
}

const TOKEN_KEY = 'rj44-push-token';

const tokenMemory: TokenMemory = {
  get: () => persistentStorage.getItem(TOKEN_KEY),
  set: (token) => persistentStorage.setItem(TOKEN_KEY, token),
};

const tokenDb: PushTokenDb = {
  claim: async (token, platform) => {
    const res = await supabase.rpc('claim_push_token', { p_token: token, p_platform: platform });
    // Before migration_v82 is applied the RPC doesn't exist: fall back to the
    // old upsert (works for a token this user already owns, or a new one).
    if (res.error?.code === 'PGRST202') {
      return supabase
        .from('device_push_tokens')
        .upsert({ user_id: (await supabase.auth.getUser()).data.user?.id, token, platform }, { onConflict: 'token' });
    }
    return res;
  },
  deleteToken: (userId, token) => supabase.from('device_push_tokens').delete().eq('user_id', userId).eq('token', token),
  deleteAllForUser: (userId) => supabase.from('device_push_tokens').delete().eq('user_id', userId),
};

/**
 * Sign-out: remove this device's push token while still authenticated (RLS),
 * so a shared device stops delivering the user's alerts. Errors are checked and
 * retried once; if it still fails, the next account to register on this device
 * takes the token over (claim_push_token). Resolves whether it succeeded.
 */
export async function clearPushTokens(userId: string): Promise<boolean> {
  if (!isSupabaseConfigured || !userId) return true;
  return removeTokensOnSignOut(tokenDb, tokenMemory, userId);
}

/** Registers the device for push when signed in, and routes taps to the job. */
export function usePushNotifications(): void {
  const router = useRouter();
  const userId = useAppStore((s) => s.userId);
  const alertsMatches = usePrefs((s) => s.alertsMatches);

  useEffect(() => {
    // Register (claim) this device's token when signed in with match alerts on;
    // remove it server-side when they're switched off — send-job-alerts pushes
    // to every stored token, so a local flag alone wouldn't stop anything.
    const action = pushSyncAction({ configured: isSupabaseConfigured, userId, alertsMatches });
    if (action === 'none' || !userId) return;
    let active = true;
    getDevicePushToken(action === 'register')
      .then((token) => {
        if (!active) return;
        if (action === 'register') {
          if (token) registerDeviceToken(tokenDb, tokenMemory, token, Platform.OS).catch(() => {});
        } else {
          unregisterDeviceToken(tokenDb, tokenMemory, userId, Platform.OS, token).catch(() => {});
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, alertsMatches]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const jobId = response.notification.request.content.data?.jobId;
      if (typeof jobId === 'string') router.push({ pathname: '/job/[id]', params: { id: jobId } });
    });
    return () => sub.remove();
  }, [router]);
}
