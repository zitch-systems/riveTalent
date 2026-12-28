// src/app/for-you.tsx — the newest open roles (lib/jobs useRecommendedJobs:
// the plain /api/jobs list, not ranked per person yet), with a seed fallback
// in demo. Entered from Home. The copy must not claim skill ranking until the
// list is ranked.
import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, Sparkles } from 'lucide-react-native';
import { IconButton, Txt } from '@/components/ui';
import { JobCard } from '@/components/JobCard';
import { BrandLoader } from '@/components/BrandLoader';
import { useRecommendedJobs } from '@/lib/jobs';
import { radii, spacing, useTheme } from '@/theme';

export default function ForYou() {
  const { colors } = useTheme();
  const router = useRouter();
  const { jobs, loading, refresh } = useRecommendedJobs();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingHorizontal: spacing.screenX, paddingTop: spacing[2] }}>
        <IconButton accessibilityLabel="Go back" onPress={() => router.back()}>
          <ArrowLeft size={18} color={colors.fg1} />
        </IconButton>
        <Txt variant="h2">For you</Txt>
      </View>

      {loading && jobs.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <BrandLoader label="Loading roles…" />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingTop: spacing[4], paddingBottom: spacing[10], gap: spacing[3] }}
          refreshControl={<RefreshControl refreshing={loading && jobs.length > 0} onRefresh={refresh} tintColor={colors.brand} />}
        >
          <Txt variant="meta" color={colors.fg3} style={{ marginBottom: spacing[1] }}>
            The newest open roles across every category.
          </Txt>
          {jobs.length === 0 ? (
            <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: spacing[16], gap: spacing[3] }}>
              <View style={{ width: 60, height: 60, borderRadius: radii.lg, backgroundColor: colors.bgSection, alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={26} color={colors.fg4} />
              </View>
              <Txt variant="h3" color={colors.fg1}>
                No roles to show yet
              </Txt>
              <Txt center color={colors.fg3} style={{ maxWidth: 260 }}>
                Pull down to refresh, or search every role from Home.
              </Txt>
            </View>
          ) : (
            jobs.map((job) => <JobCard key={job.id} job={job} />)
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
