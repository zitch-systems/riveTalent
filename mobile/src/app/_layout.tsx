// src/app/_layout.tsx — root layout: fonts, providers, navigation stack.
import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Sora_400Regular,
  Sora_500Medium,
  Sora_600SemiBold,
  Sora_700Bold,
  Sora_800ExtraBold,
} from '@expo-google-fonts/sora';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { AuthProvider } from '@/lib/auth';
import { initSentry, withSentry } from '@/lib/sentry';
import { Toaster } from '@/components/Toaster';
import { darkColors, palette, radii } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});
initSentry();

function RootLayout() {
  const [loaded, fontError] = useFonts({
    Sora_400Regular,
    Sora_500Medium,
    Sora_600SemiBold,
    Sora_700Bold,
    Sora_800ExtraBold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });

  useEffect(() => {
    if (loaded || fontError) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, fontError]);

  if (!loaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="auto" />
          <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="(auth)" />
            {/* Root-level (not in (auth)) so the recovery session doesn't bounce
                the user off before they can set a new password. */}
            <Stack.Screen name="reset-password" />
            <Stack.Screen name="job/[id]" options={{ presentation: 'card' }} />
          </Stack>
          <Toaster />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Wrapped for Sentry routing/error instrumentation (no-op without a DSN).
export default withSentry(RootLayout);

/**
 * Expo Router's root error boundary — catches render errors anywhere in the
 * navigation tree and turns a hard native crash ("the app just closed") into a
 * recoverable screen that SHOWS the actual error. Deliberately self-contained:
 * it renders ABOVE the providers (theme / safe-area / auth), one of which may be
 * what failed, so it uses only inline styles and the system font. The secondary
 * action clears AsyncStorage to escape a crash loop caused by a corrupt
 * persisted session.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={eb.root}>
      <View style={eb.card}>
        <Text style={eb.badge} accessibilityElementsHidden importantForAccessibility="no">!</Text>
        <Text style={eb.title} accessibilityRole="header">Something went wrong</Text>
        <Text style={eb.sub}>
          The app hit an unexpected error. Try again — and if it keeps happening, reset local data to clear a stale session.
        </Text>
        <ScrollView style={eb.box} contentContainerStyle={{ padding: 12 }}>
          <Text style={eb.mono}>{error?.message || 'Unknown error'}</Text>
        </ScrollView>
        <Pressable style={[eb.btn, eb.btnPrimary]} onPress={() => retry()} accessibilityRole="button">
          <Text style={eb.btnPrimaryText}>Try again</Text>
        </Pressable>
        <Pressable
          style={eb.btn}
          accessibilityRole="button"
          onPress={async () => {
            try {
              await AsyncStorage.clear();
            } catch {
              /* ignore — best-effort reset */
            }
            retry();
          }}
        >
          <Text style={eb.btnText}>Reset app data &amp; retry</Text>
        </Pressable>
      </View>
    </View>
  );
}

// Static token values only (no theme hook: this renders above the providers).
const eb = StyleSheet.create({
  root: { flex: 1, backgroundColor: darkColors.bgApp, alignItems: 'center', justifyContent: 'center', padding: 24, paddingTop: 80 },
  card: { width: '100%', maxWidth: 420, backgroundColor: darkColors.bgCard, borderRadius: radii.xl, borderWidth: 1, borderColor: darkColors.border1, padding: 24, gap: 12 },
  badge: { width: 40, height: 40, borderRadius: radii.logo, backgroundColor: darkColors.dangerBg, color: darkColors.dangerText, textAlign: 'center', lineHeight: 40, fontSize: 22, fontWeight: '800', overflow: 'hidden' },
  title: { color: darkColors.fg1, fontSize: 21, fontWeight: '800' },
  sub: { color: darkColors.fg2, fontSize: 15, lineHeight: 22 },
  box: { maxHeight: 160, backgroundColor: darkColors.bgApp, borderRadius: radii.row, borderWidth: 1, borderColor: darkColors.border1 },
  mono: { color: darkColors.dangerText, fontSize: 12.5, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  btn: { height: 48, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: darkColors.border2 },
  btnPrimary: { backgroundColor: palette.brand600, borderColor: palette.brand600 },
  btnPrimaryText: { color: palette.white, fontSize: 15, fontWeight: '700' },
  btnText: { color: darkColors.fg1, fontSize: 15, fontWeight: '600' },
});
