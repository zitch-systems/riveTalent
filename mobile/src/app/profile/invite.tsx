// src/app/profile/invite.tsx — share the app through the native sheet. No reward
// is offered: nothing records or grants one. The link carries the user's referral
// code when there is one (lib/referrals), which the web uses to credit agents.
import React from 'react';
import { ScrollView, Share, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, Share2 } from 'lucide-react-native';
import { Button, Card, IconButton, Txt } from '@/components/ui';
import { useReferral } from '@/lib/referrals';
import { referralLink } from '@/lib/format';
import { spacing, useTheme } from '@/theme';

export default function Invite() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, loading } = useReferral();
  const link = state.code ? referralLink(state.code) : 'https://www.rivetalent.com';

  const share = () => {
    Share.share({ message: `I'm using RiveTalent AI to find remote jobs: ${link}` }).catch(() => {});
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingHorizontal: spacing.screenX, paddingTop: spacing[2] }}>
        <IconButton accessibilityLabel="Go back" onPress={() => router.back()}>
          <ArrowLeft size={18} color={colors.fg1} />
        </IconButton>
        <Txt variant="h2">Invite friends</Txt>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingTop: spacing[5], paddingBottom: spacing[10] }}
      >
        <Card style={{ padding: spacing[5], gap: spacing[4] }}>
          <View style={{ gap: 5 }}>
            <Txt variant="h2" center>
              Share RiveTalent AI
            </Txt>
            <Txt variant="body" color={colors.fg3} center>
              Send the link to someone looking for remote work.
            </Txt>
          </View>
          <Button label="Share link" icon={<Share2 size={18} color="#fff" />} loading={loading} onPress={share} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
