// src/components/PaywallCard.tsx — a plan gate card with one CTA that opens
// the Plans screen. Shown where a feature is plan-gated. The title must name
// every plan that unlocks the feature (the AI tools open on a Day Pass or Pro,
// see lib/entitlements canUseAI), so the CTA is neutral: "See plans". Styled
// like the web paywall: a navy lock badge, a short title and one primary
// action. It shows no prices; those live on the Plans screen.
import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { LockKeyhole } from 'lucide-react-native';
import { Button, Card, Txt } from './ui';
import { palette, spacing, useTheme } from '@/theme';

export function PaywallCard({ title, subtitle, cta = 'See plans' }: { title: string; subtitle: string; cta?: string }) {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  return (
    <Card style={{ padding: spacing[6], gap: spacing[4], alignItems: 'center' }}>
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 13,
          backgroundColor: isDark ? colors.surface3 : palette.navy,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <LockKeyhole size={22} color="#ffffff" />
      </View>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Txt variant="h2" center>
          {title}
        </Txt>
        <Txt variant="body" color={colors.fg3} center>
          {subtitle}
        </Txt>
      </View>
      <Button label={cta} onPress={() => router.push('/profile/plans')} />
    </Card>
  );
}
