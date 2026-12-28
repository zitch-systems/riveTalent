// src/app/onboarding.tsx — first-run intro (3 slides). Shown once, gated by the
// persisted `onboarded` flag (store/prefs); the entry redirect routes here.
// Copy follows the honesty rules: no job counts or vetting claims we can't
// back up, and no promise of a per-role match score (no screen shows one; the
// skills on a profile only move roles that use them up the Home feed).
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowRight, BellRing, Globe2, Target, type LucideIcon } from 'lucide-react-native';
import { Button, Txt } from '@/components/ui';
import { BrandLockup } from '@/components/BrandMark';
import { usePrefs } from '@/store/prefs';
import { fonts, radii, shadows, spacing, useTheme } from '@/theme';

const SLIDES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Globe2,
    title: 'Remote jobs in one place',
    body: 'Roles from employer boards and trusted feeds, with the location and source each listing states.',
  },
  {
    icon: Target,
    title: 'Built around your skills',
    body: 'Add your skills and roles that use them move up your feed — then apply in one tap.',
  },
  { icon: BellRing, title: 'Never miss a role', body: 'Save jobs and track every application. Pro adds email alerts for new roles.' },
];

export default function Onboarding() {
  const { colors } = useTheme();
  const router = useRouter();
  const setOnboarded = usePrefs((s) => s.setOnboarded);
  const [step, setStep] = useState(0);

  const slide = SLIDES[step];
  const Icon = slide.icon;
  const last = step === SLIDES.length - 1;

  function finish() {
    setOnboarded(true);
    router.replace('/');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <View style={{ flex: 1, paddingHorizontal: spacing.authX, paddingTop: spacing[4] }}>
        {/* top: wordmark + skip */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <BrandLockup size={17} />
          {!last ? (
            <Pressable
              onPress={finish}
              hitSlop={8}
              accessibilityRole="button"
              style={({ pressed }) => [
                { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing[3], borderRadius: radii.md },
                pressed && { backgroundColor: colors.bgSection },
              ]}
            >
              <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 14 }} color={colors.fg3}>
                Skip
              </Txt>
            </Pressable>
          ) : null}
        </View>

        {/* slide */}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing[6] }}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
              width: 128,
              height: 128,
              borderRadius: 64,
              backgroundColor: colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={[
                {
                  width: 76,
                  height: 76,
                  borderRadius: 20,
                  backgroundColor: colors.bgCard,
                  borderWidth: 1,
                  borderColor: colors.border1,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                shadows.raised,
              ]}
            >
              <Icon size={34} color={colors.primaryInk} strokeWidth={1.9} />
            </View>
          </View>
          <View style={{ gap: spacing[3], alignItems: 'center' }}>
            <Txt variant="h1" center accessibilityRole="header">
              {slide.title}
            </Txt>
            <Txt center color={colors.fg3} style={{ fontSize: 15, lineHeight: 23, maxWidth: 320 }}>
              {slide.body}
            </Txt>
          </View>
        </View>

        {/* dots + CTA */}
        <View style={{ paddingBottom: spacing[5], gap: spacing[5] }}>
          <View
            accessible
            accessibilityLabel={`Step ${step + 1} of ${SLIDES.length}`}
            style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}
          >
            {SLIDES.map((_, i) => (
              <View
                key={i}
                style={{
                  width: i === step ? 24 : 8,
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: i === step ? colors.primary : colors.border2,
                }}
              />
            ))}
          </View>
          <Button
            label={last ? 'Get started' : 'Next'}
            onPress={() => (last ? finish() : setStep((s) => s + 1))}
            icon={<ArrowRight size={18} color="#fff" />}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}
