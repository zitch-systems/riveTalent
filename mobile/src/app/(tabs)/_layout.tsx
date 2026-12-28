// src/app/(tabs)/_layout.tsx — bottom tab bar:
// Home · Search · Applied · Saved · Profile (five evenly-spaced tabs).
// Order + labels follow CLAUDE.md §4; the Applied tab carries a count badge
// when the user has applications. Styled like the web bottom nav: the active
// tab's icon sits in a soft primary pill and its label turns primary.
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Redirect, Tabs } from 'expo-router';
import { Bookmark, ClipboardList, House, Search, User } from 'lucide-react-native';
import { useAuth } from '@/lib/auth';
import { usePushNotifications } from '@/lib/push';
import { useAppStore } from '@/store/app';
import { fonts, fontSizes, palette, radii, useTheme } from '@/theme';

const ICONS: Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>> = {
  index: House,
  jobs: Search,
  applications: ClipboardList,
  saved: Bookmark,
  profile: User,
};
const LABELS: Record<string, string> = { index: 'Home', jobs: 'Search', applications: 'Applied', saved: 'Saved', profile: 'Profile' };

// Minimal shape of the props expo-router/react-navigation passes to tabBar.
type TabBarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  navigation: { navigate: (name: string) => void };
};

function TabBar({ state, navigation }: TabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // §4: the Applied tab shows a count badge when applications exist.
  const appliedCount = useAppStore((s) => Object.keys(s.applied).length);
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: colors.tabBar,
        borderTopWidth: 1,
        borderTopColor: colors.border1,
        paddingTop: 4,
        paddingBottom: Math.max(6, insets.bottom),
        paddingHorizontal: 4,
      }}
    >
      {state.routes
        .filter((r) => r.name in ICONS)
        .map((route) => {
          const idx = state.routes.findIndex((r) => r.key === route.key);
          const focused = state.index === idx;
          const Icon = ICONS[route.name];
          const tint = focused ? colors.primaryInk : colors.fg3;
          const badge = route.name === 'applications' && appliedCount > 0 ? appliedCount : 0;
          return (
            <Pressable
              key={route.key}
              onPress={() => navigation.navigate(route.name)}
              accessibilityRole="tab"
              accessibilityLabel={badge ? `${LABELS[route.name]}, ${badge} applications` : LABELS[route.name]}
              accessibilityState={{ selected: focused }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 56, paddingTop: 4 }}
            >
              <View
                style={{
                  width: 56,
                  height: 28,
                  borderRadius: radii.pill,
                  backgroundColor: focused ? colors.primarySoft : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={21} color={tint} strokeWidth={focused ? 2.2 : 1.9} />
                {badge ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: -3,
                      right: 6,
                      minWidth: 20,
                      height: 20,
                      paddingHorizontal: 4,
                      borderRadius: 999,
                      backgroundColor: colors.primary,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 2,
                      borderColor: colors.tabBar,
                    }}
                  >
                    <Text style={{ fontFamily: fonts.displayBold, fontSize: 12, lineHeight: 15, color: palette.white }}>{badge > 9 ? '9+' : badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={{ fontFamily: focused ? fonts.displaySemibold : fonts.displayMedium, fontSize: fontSizes.xs, lineHeight: 16, color: tint }}>
                {LABELS[route.name]}
              </Text>
            </Pressable>
          );
        })}
    </View>
  );
}

export default function TabsLayout() {
  const { authed } = useAuth();
  // Registers for push + routes notification taps; no-ops until signed in.
  usePushNotifications();
  if (!authed) return <Redirect href="/(auth)/sign-in" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...(props as unknown as TabBarProps)} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="jobs" />
      <Tabs.Screen name="applications" />
      <Tabs.Screen name="saved" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
