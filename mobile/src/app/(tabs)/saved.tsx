// src/app/(tabs)/saved.tsx — the user's saved jobs. Live mode fetches from
// saved_jobs IDs hydrated through the trusted jobs API; demo derives from the seed set. Either way the
// displayed list is filtered by the live store so unsaving removes a card
// instantly.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Bookmark, TriangleAlert } from 'lucide-react-native';
import { JobCard } from '@/components/JobCard';
import { BrandLoader } from '@/components/BrandLoader';
import { Button, EmptyState, Screen, Txt } from '@/components/ui';
import { SEED_JOBS } from '@/lib/seed';
import { isSupabaseConfigured } from '@/lib/supabase';
import { scheduleAfterAuth } from '@/lib/jobs';
import { onSessionChange } from '@/lib/session-change';
import { fetchSavedJobs } from '@/lib/user-state';
import { useAppStore } from '@/store/app';
import { spacing, useTheme } from '@/theme';
import type { Job } from '@/lib/types';

function useSavedJobs(): { jobs: Job[]; loading: boolean; refreshing: boolean; failed: boolean; refresh: () => void } {
  const userId = useAppStore((s) => s.userId);
  const savedIds = useAppStore((s) => s.saved);
  const [fetched, setFetched] = useState<Job[]>([]);
  const [fetchedFor, setFetchedFor] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(isSupabaseConfigured && userId));
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const reqRef = useRef(0);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) {
      ++reqRef.current;
      setFailed(false);
      setFetched([]);
      setFetchedFor(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    const reqId = ++reqRef.current;
    setFetched([]);
    setFetchedFor(null);
    setFailed(false);
    setLoading(true);
    fetchSavedJobs(userId)
      .then((jobs) => {
        if (reqId !== reqRef.current) return;
        setFetched(jobs);
        setFetchedFor(userId);
      })
      .catch(() => {
        if (reqId === reqRef.current) setFailed(true);
      })
      .finally(() => {
        if (reqId === reqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      ++reqRef.current;
    };
  }, [userId, nonce]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = onSessionChange(() => {
      ++reqRef.current;
      setFetched([]);
      setFetchedFor(null);
      setLoading(true);
      setRefreshing(false);
      if (timer) clearTimeout(timer);
      timer = scheduleAfterAuth(() => setNonce((n) => n + 1));
    });
    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  const jobs = useMemo(() => {
    const source = !isSupabaseConfigured ? SEED_JOBS : fetchedFor === userId ? fetched : [];
    return source.filter((j) => savedIds.includes(j.id));
  }, [fetched, fetchedFor, savedIds, userId]);

  return {
    jobs,
    loading,
    refreshing,
    failed,
    refresh: () => {
      setRefreshing(true);
      setNonce((n) => n + 1);
    },
  };
}

export default function Saved() {
  const { colors } = useTheme();
  const router = useRouter();
  const { jobs, loading, refreshing, failed, refresh } = useSavedJobs();

  return (
    <Screen scroll refreshing={refreshing} onRefresh={refresh} contentStyle={{ gap: spacing[4], paddingTop: spacing[2] }}>
      <View>
        <Txt variant="screenTitle">Saved</Txt>
        <Txt variant="meta" color={colors.fg3} style={{ marginTop: 2 }}>
          {failed ? 'Not loaded' : `${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'} saved`}
        </Txt>
      </View>

      {loading ? (
        <View style={{ paddingVertical: spacing[16], alignItems: 'center' }}>
          <BrandLoader label="Loading saved jobs…" />
        </View>
      ) : failed ? (
        <EmptyState
          style={{ paddingVertical: spacing[12] }}
          icon={<TriangleAlert size={18} color={colors.warnText} />}
          title="Couldn't load saved jobs"
          description="Check your connection, then try again."
          action={<Button label="Try again" full={false} onPress={refresh} style={{ alignSelf: 'center' }} />}
        />
      ) : jobs.length === 0 ? (
        <EmptyState
          style={{ paddingVertical: spacing[12] }}
          icon={<Bookmark size={18} color={colors.primaryInk} />}
          title="No saved jobs yet"
          description="Tap the bookmark on any role to save it for later."
          action={<Button label="Browse jobs" full={false} onPress={() => router.push('/(tabs)/jobs')} />}
        />
      ) : (
        <View style={{ gap: spacing[3] }}>
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </View>
      )}
    </Screen>
  );
}
