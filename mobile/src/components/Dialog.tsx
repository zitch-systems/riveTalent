// src/components/Dialog.tsx — a small, on-brand alert dialog used in place of the
// OS `Alert.alert`. Centered card, a tone badge (icon + soft tint, so the tone
// never relies on colour alone) and a single primary dismiss action.
// Tap the backdrop or the button to close (Android back closes it too).
import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react-native';
import { Txt } from './ui';
import { fonts, palette, radii, shadows, spacing, useTheme } from '@/theme';

export type DialogTone = 'error' | 'success' | 'info';

export interface DialogData {
  title: string;
  message: string;
  tone?: DialogTone;
  cta?: string;
}

export function Dialog({ data, onClose }: { data: DialogData | null; onClose: () => void }) {
  const { colors } = useTheme();
  const tone = data?.tone ?? 'error';
  const accent = tone === 'error' ? colors.dangerText : tone === 'success' ? colors.successText : colors.primaryInk;
  const tintBg = tone === 'error' ? colors.dangerBg : tone === 'success' ? colors.successBg : colors.primarySoft;
  const Icon = tone === 'error' ? AlertTriangle : tone === 'success' ? CheckCircle2 : Info;

  return (
    <Modal visible={!!data} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing[6] }}>
        {/* Backdrop: a sibling behind the card (not a parent), so taps inside
            the card never reach it and no pressable is nested in another. */}
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        />
        <View
          accessibilityViewIsModal
          style={[
            {
              width: '100%',
              maxWidth: 360,
              backgroundColor: colors.bgCard,
              borderRadius: radii.xl,
              borderWidth: 1,
              borderColor: colors.border1,
              padding: spacing[6],
              gap: spacing[3],
              alignItems: 'center',
            },
            shadows.float,
          ]}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ width: 48, height: 48, borderRadius: radii.logo, backgroundColor: tintBg, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon size={24} color={accent} strokeWidth={2.2} />
          </View>
          <Txt variant="h2" center color={colors.fg1}>
            {data?.title}
          </Txt>
          <Txt center color={colors.fg3} style={{ fontSize: 15, lineHeight: 22 }}>
            {data?.message}
          </Txt>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({ pressed }) => [
              {
                marginTop: spacing[2],
                alignSelf: 'stretch',
                height: 48,
                borderRadius: radii.md,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              },
              pressed && { opacity: 0.9 },
            ]}
          >
            <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 15, color: palette.white }}>{data?.cta ?? 'Got it'}</Txt>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
