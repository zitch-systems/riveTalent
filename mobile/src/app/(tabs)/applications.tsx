// src/app/(tabs)/applications.tsx — application tracker (handoff §4).
// Status is now editable: tap a row's status pill to move it through the
// pipeline (applied → screening → interview → offer / rejected / withdrawn).
// The store's `applied` map is the source of truth (optimistic + write-through);
// job objects are resolved from the user's fetched applications (or the seed).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Check, ChevronDown, ClipboardList, TriangleAlert } from 'lucide-react-native';
import { Button, Card, Chip, EmptyState, Pill, Screen, Txt } from '@/components/ui';
import { CompanyLogo } from '@/components/CompanyLogo';
import { BrandLoader } from '@/components/BrandLoader';
import { SEED_JOBS } from '@/lib/seed';
import { STATUS_FLOW, STATUS_LABEL, type AppStatus } from '@/lib/types';
import { applicationStats, inStatusFilter, STATUS_FILTERS, type StatusFilter } from '@/lib/stats';
import { appliedDateLabel } from '@/lib/format';
import { isSupabaseConfigured } from '@/lib/supabase';
import { scheduleAfterAuth } from '@/lib/jobs';
import { onSessionChange } from '@/lib/session-change';
import { captureError } from '@/lib/sentry';
import { fetchApplicationItems, updateApplicationNote } from '@/lib/user-state';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';
import { fonts, radii, shadows, spacing, useTheme } from '@/theme';
import type { Job } from '@/lib/types';

/** The job objects behind the user's applications, keyed by id (+ loading). */
function useApplicationJobs(appliedKey: string): {
  jobsById: Record<string, Job>;
  notesById: Record<string, string>;
  appliedAtById: Record<string, string>;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => void;
} {
  const userId = useAppStore((s) => s.userId);
  const [jobsById, setJobsById] = useState<Record<string, Job>>({});
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [appliedAtById, setAppliedAtById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(Boolean(isSupabaseConfigured && userId));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [fetchedFor, setFetchedFor] = useState<string | null>(null);
  const reqRef = useRef(0);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) {
      const map: Record<string, Job> = {};
      if (!isSupabaseConfigured) for (const j of SEED_JOBS) map[j.id] = j;
      ++reqRef.current;
      setError(null);
      setJobsById(map);
      setFetchedFor(isSupabaseConfigured ? null : 'demo');
      setNotesById({});
      setAppliedAtById({});
      setLoading(false);
      setRefreshing(false);
      return;
    }
    const reqId = ++reqRef.current;
    setError(null);
    setJobsById({});
    setNotesById({});
    setAppliedAtById({});
    setFetchedFor(null);
    setLoading(true);
    fetchApplicationItems(userId)
      .then((items) => {
        if (reqId !== reqRef.current) return;
        const map: Record<string, Job> = {};
        const notes: Record<string, string> = {};
        const appliedAt: Record<string, string> = {};
        for (const it of items) {
          map[it.job.id] = it.job;
          if (it.notes) notes[it.job.id] = it.notes;
          if (it.appliedAt) appliedAt[it.job.id] = it.appliedAt;
        }
        const current = useAppStore.getState();
        if (current.userId === userId) {
          const remote = Object.fromEntries(items.map((it) => [it.job.id, it.status]));
          useAppStore.setState({ applied: { ...remote, ...current.applied } });
        }
        setJobsById(map);
        setNotesById(notes);
        setAppliedAtById(appliedAt);
        setFetchedFor(userId);
      })
      .catch(() => { if (reqId === reqRef.current) setError('Could not load applications. Please try again.'); })
      .finally(() => {
        if (reqId === reqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      ++reqRef.current;
    };
    // appliedKey re-fetches when the *set* of applications changes (new apply),
    // not on every status edit.
  }, [userId, appliedKey, nonce]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = onSessionChange(() => {
      ++reqRef.current;
      setJobsById({});
      setNotesById({});
      setAppliedAtById({});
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

  return {
    jobsById: !isSupabaseConfigured || fetchedFor === userId ? jobsById : {},
    notesById: !isSupabaseConfigured || fetchedFor === userId ? notesById : {},
    appliedAtById: !isSupabaseConfigured || fetchedFor === userId ? appliedAtById : {},
    loading,
    refreshing,
    error,
    refresh: () => {
      setRefreshing(true);
      setNonce((n) => n + 1);
    },
  };
}

function ManageSheet({
  editing,
  onClose,
  onPickStatus,
  onSaveNote,
}: {
  editing: { jobId: string; current: AppStatus; note: string } | null;
  onClose: () => void;
  onPickStatus: (s: AppStatus) => void;
  onSaveNote: (note: string) => void;
}) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [note, setNote] = useState('');
  useEffect(() => {
    setNote(editing?.note ?? '');
  }, [editing?.jobId]);

  return (
    <Modal visible={!!editing} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={{ flex: 1, backgroundColor: colors.overlay }}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close"
      />
      <View
        accessibilityViewIsModal
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: colors.bgCard,
          borderTopLeftRadius: radii.xl,
          borderTopRightRadius: radii.xl,
          borderWidth: isDark ? 1 : 0,
          borderBottomWidth: 0,
          borderColor: colors.border1,
          paddingHorizontal: spacing[5],
          paddingTop: spacing[3],
          paddingBottom: Math.max(spacing[5], insets.bottom + spacing[3]),
          gap: spacing[2],
        }}
      >
        <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 999, backgroundColor: colors.border2, marginBottom: spacing[3] }} />
        <Txt variant="eyebrow" color={colors.fg3} accessibilityRole="header">
          Update status
        </Txt>
        {STATUS_FLOW.map((s) => {
          const selected = editing?.current === s;
          return (
            <Pressable
              key={s}
              onPress={() => onPickStatus(s)}
              accessibilityRole="radio"
              accessibilityLabel={STATUS_LABEL[s]}
              accessibilityState={{ checked: selected, selected }}
              style={({ pressed }) => [
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  minHeight: 46,
                  paddingVertical: 11,
                  paddingHorizontal: spacing[4],
                  borderRadius: radii.md,
                  backgroundColor: selected ? colors.primarySoft : 'transparent',
                },
                pressed && !selected && { backgroundColor: colors.bgSection },
              ]}
            >
              <Txt
                style={{
                  fontFamily: selected ? fonts.displaySemibold : fonts.bodyMedium,
                  fontSize: 15,
                  lineHeight: 20,
                  color: selected ? colors.primarySoftInk : colors.fg1,
                }}
              >
                {STATUS_LABEL[s]}
              </Txt>
              {selected ? <Check size={18} color={colors.primarySoftInk} strokeWidth={2.5} /> : null}
            </Pressable>
          );
        })}

        <Txt variant="eyebrow" color={colors.fg3} accessibilityRole="header" style={{ marginTop: spacing[3] }}>
          Notes
        </Txt>
        <Card style={{ padding: spacing[4] }}>
          <TextInput
            value={note}
            onChangeText={setNote}
            accessibilityLabel="Notes"
            placeholder="Recruiter, next step, salary discussed…"
            placeholderTextColor={colors.fg4}
            multiline
            maxLength={1000}
            textAlignVertical="top"
            style={{ minHeight: 64, fontFamily: fonts.body, fontSize: 15, color: colors.fg1, lineHeight: 22 }}
          />
        </Card>
        <Button label="Save" onPress={() => onSaveNote(note)} style={{ marginTop: spacing[3] }} />
      </View>
    </Modal>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  const { colors } = useTheme();
  return (
    <Card style={{ flex: 1, padding: spacing[3], gap: 2, ...(accent ? { backgroundColor: colors.successBg, borderColor: colors.successBorder } : null) }}>
      <Txt variant="stat" color={accent ? colors.successText : colors.fg1}>
        {value}
      </Txt>
      <Txt variant="meta" color={colors.fg3} numberOfLines={1}>
        {label}
      </Txt>
    </Card>
  );
}

export default function Applications() {
  const { colors } = useTheme();
  const router = useRouter();
  const applied = useAppStore((s) => s.applied);
  const updateStatus = useAppStore((s) => s.updateStatus);
  const userId = useAppStore((s) => s.userId);
  const appliedKey = Object.keys(applied).sort().join(',');
  const { jobsById, notesById, appliedAtById, loading, refreshing, error, refresh } = useApplicationJobs(appliedKey);
  const [editing, setEditing] = useState<{ jobId: string; current: AppStatus; note: string } | null>(null);
  const [noteOverrides, setNoteOverrides] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<StatusFilter>('all');
  // Text of a note that failed to save, so reopening the sheet doesn't lose it.
  const unsavedNotes = useRef<Record<string, string>>({});
  const noteFor = (jobId: string) => noteOverrides[jobId] ?? notesById[jobId] ?? '';

  const stats = applicationStats(applied);
  const items = useMemo(() => {
    return Object.keys(applied)
      .map((id) => ({ job: jobsById[id], status: applied[id] }))
      .filter((it): it is { job: Job; status: AppStatus } => Boolean(it.job))
      .sort((a, b) => STATUS_FLOW.indexOf(a.status) - STATUS_FLOW.indexOf(b.status));
  }, [applied, jobsById]);
  const visible = useMemo(() => items.filter((it) => inStatusFilter(it.status, filter)), [items, filter]);

  const statusStyle = (s: AppStatus): { bg: string; fg: string; border?: string } => {
    switch (s) {
      case 'applied':
        return { bg: colors.infoBg, fg: colors.infoText, border: colors.infoBorder };
      case 'screening':
        return { bg: colors.warnBg, fg: colors.warnText, border: colors.warnBorder };
      case 'interview':
      case 'offer':
        return { bg: colors.successBg, fg: colors.successText, border: colors.successBorder };
      case 'rejected':
        return { bg: colors.dangerBg, fg: colors.dangerText, border: colors.dangerBorder };
      case 'withdrawn':
      default:
        return { bg: colors.bgSection, fg: colors.fg3, border: colors.border2 };
    }
  };

  return (
    <Screen scroll refreshing={refreshing} onRefresh={refresh} contentStyle={{ gap: spacing[4], paddingTop: spacing[2] }}>
      <View>
        <Txt variant="screenTitle">Applications</Txt>
        <Txt variant="meta" color={colors.fg3} style={{ marginTop: 2 }}>
          {items.length} {items.length === 1 ? 'application' : 'applications'} tracked
        </Txt>
      </View>

      {loading ? (
        <View style={{ paddingVertical: spacing[16], alignItems: 'center' }}>
          <BrandLoader label="Loading applications…" />
        </View>
      ) : error ? (
        <EmptyState
          style={{ paddingVertical: spacing[12] }}
          icon={<TriangleAlert size={18} color={colors.warnText} />}
          title="Couldn't load applications"
          description={error}
          action={<Button label="Try again" full={false} onPress={refresh} style={{ alignSelf: 'center' }} />}
        />
      ) : items.length === 0 ? (
        <EmptyState
          style={{ paddingVertical: spacing[12] }}
          icon={<ClipboardList size={18} color={colors.primaryInk} />}
          title={isSupabaseConfigured && !userId ? 'Sign in to track applications' : 'No applications yet'}
          description={isSupabaseConfigured && !userId ? 'Sign in to view your saved application history.' : 'Apply to a role from the feed and track its progress here.'}
          action={
            <Button label={isSupabaseConfigured && !userId ? "Sign in" : "Browse jobs"} full={false} onPress={() => router.push(isSupabaseConfigured && !userId ? '/(auth)/sign-in' : '/(tabs)/jobs')} style={{ alignSelf: 'center' }} />
          }
        />
      ) : (
        <>
          {/* insights */}
          <View style={{ flexDirection: 'row', gap: spacing[2] }}>
            <Stat label="Interviews" value={String(stats.interviewing)} />
            <Stat label="Offers" value={String(stats.offers)} />
            <Stat label="Response" value={`${stats.responseRate}%`} accent />
          </View>

          {/* status filter */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing[2], rowGap: 0 }}>
            {STATUS_FILTERS.map((f) => (
              <Chip key={f.key} label={f.label} active={filter === f.key} onPress={() => setFilter(f.key)} />
            ))}
          </View>

          {visible.length === 0 ? (
            <Txt center color={colors.fg3} style={{ paddingVertical: spacing[10] }}>
              No applications in this view.
            </Txt>
          ) : (
            <View style={{ gap: spacing[3] }}>
              {visible.map(({ job, status }) => {
                const c = statusStyle(status);
                return (
                  // A card holding two sibling targets: the job (opens it) and
                  // the status badge (opens the manage sheet). Not nested.
                  <View
                    key={job.id}
                    style={[
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        borderRadius: radii.lg,
                        backgroundColor: colors.bgCard,
                        borderWidth: 1,
                        borderColor: colors.border1,
                      },
                      shadows.card,
                    ]}
                  >
                  <Pressable
                    onPress={job.unavailable ? undefined : () => router.push({ pathname: '/job/[id]', params: { id: job.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`${job.role} at ${job.company}, ${STATUS_LABEL[status]}${job.unavailable ? ', listing unavailable' : ''}`}
                    style={({ pressed }) => [
                      {
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: spacing[3],
                        padding: spacing[3],
                        paddingRight: spacing[1],
                        borderTopLeftRadius: radii.lg - 1,
                        borderBottomLeftRadius: radii.lg - 1,
                      },
                      pressed && !job.unavailable && { backgroundColor: colors.bgSection },
                    ]}
                  >
                    <CompanyLogo job={job} size={40} />
                    <View style={{ flex: 1 }}>
                      <Txt variant="cardTitle" color={colors.fg1} numberOfLines={1}>
                        {job.role}
                      </Txt>
                      <Txt variant="meta" color={colors.fg3} numberOfLines={1}>
                        {job.company} · {job.location}
                      </Txt>
                      {appliedDateLabel(appliedAtById[job.id] ?? null) ? (
                        <Txt variant="meta" color={colors.fg4} numberOfLines={1} style={{ marginTop: 1 }}>
                          Applied {appliedDateLabel(appliedAtById[job.id] ?? null)}
                        </Txt>
                      ) : null}
                      {job.unavailable ? (
                        <Txt variant="meta" color={colors.warnText} numberOfLines={1} style={{ marginTop: 1 }}>
                          Original listing unavailable
                        </Txt>
                      ) : null}
                      {noteFor(job.id) ? (
                        <Txt variant="meta" color={colors.fg4} numberOfLines={1} style={{ marginTop: 1, fontStyle: 'italic' }}>
                          {noteFor(job.id)}
                        </Txt>
                      ) : null}
                    </View>
                  </Pressable>
                    <Pressable
                      hitSlop={4}
                      onPress={() => setEditing({ jobId: job.id, current: status, note: unsavedNotes.current[job.id] ?? noteFor(job.id) })}
                      accessibilityRole="button"
                      accessibilityLabel={`Status: ${STATUS_LABEL[status]}. Tap to manage`}
                      style={({ pressed }) => [
                        { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: spacing[1], paddingRight: spacing[3], borderRadius: radii.md },
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      <Pill label={STATUS_LABEL[status]} bg={c.bg} fg={c.fg} border={c.border} small />
                      <ChevronDown size={14} color={colors.fg4} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </>
      )}

      <ManageSheet
        editing={editing}
        onClose={() => setEditing(null)}
        onPickStatus={(s) => {
          if (!editing) return;
          updateStatus(editing.jobId, s);
          setEditing({ ...editing, current: s });
        }}
        onSaveNote={async (note) => {
          if (!editing) return;
          const jobId = editing.jobId;
          const previous = noteOverrides[jobId];
          setNoteOverrides((m) => ({ ...m, [jobId]: note }));
          setEditing(null);
          try {
            if (isSupabaseConfigured && userId) await updateApplicationNote(userId, jobId, note);
            delete unsavedNotes.current[jobId];
            toast('Note saved', 'success');
          } catch (e) {
            captureError(e, { scope: 'save-note', id: jobId });
            unsavedNotes.current[jobId] = note;
            setNoteOverrides((m) => {
              const next = { ...m };
              if (previous === undefined) delete next[jobId];
              else next[jobId] = previous;
              return next;
            });
            toast("Couldn't save your note. Open it again to retry.", 'error');
          }
        }}
      />
    </Screen>
  );
}
