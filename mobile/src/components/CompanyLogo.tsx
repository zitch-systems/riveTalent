// src/components/CompanyLogo.tsx — a company logo: the real image (expo-image)
// when the job has a logoUrl, otherwise a neutral tile with the company
// initial, like the web's CompanyLogo. A masked employer (initial "?") gets a
// building icon so nothing about the employer is implied. The per-company
// gradient in `job.grad` is no longer drawn: the tiles stay calm and on-brand.
import React from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Building2 } from 'lucide-react-native';
import type { Job } from '@/lib/types';
import { fonts, radii, useTheme } from '@/theme';

export function CompanyLogo({
  job,
  size = 40,
  radius = radii.logo,
}: {
  job: Pick<Job, 'logo' | 'grad' | 'logoUrl'>;
  size?: number;
  radius?: number;
}) {
  const { colors } = useTheme();
  if (job.logoUrl) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: '#ffffff',
          borderWidth: 1,
          borderColor: colors.border1,
          padding: Math.round(size * 0.12),
          overflow: 'hidden',
        }}
      >
        <Image
          source={{ uri: job.logoUrl }}
          style={{ flex: 1 }}
          contentFit="contain"
          transition={120}
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  }
  const masked = !job.logo || job.logo === '?';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: colors.bgSection,
        borderWidth: 1,
        borderColor: colors.border1,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {masked ? (
        <Building2 size={Math.round(Math.min(28, Math.max(16, size * 0.42)))} color={colors.fg4} strokeWidth={1.8} />
      ) : (
        <Text style={{ fontFamily: fonts.displayBold, fontSize: Math.round(size * 0.4), color: colors.fg2 }}>{job.logo}</Text>
      )}
    </View>
  );
}
