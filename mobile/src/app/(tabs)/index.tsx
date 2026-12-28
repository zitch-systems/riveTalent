// src/app/(tabs)/index.tsx — Home / Match feed (handoff §2).
// FlatList with pull-to-refresh + pagination, real search + filter sheet, real
// greeting/stats, and skill-personalised match ranking. Switches to the tablet
// master–detail layout at ≥ 840px.
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Pressable, RefreshControl, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ChevronRight, SearchX, Search, SlidersHorizontal, Target, TriangleAlert, X } from 'lucide-react-native';
import { Avatar, Card, EmptyState, ResponsiveGradientBackground, TextButton, Txt } from '@/components/ui';
import { JobCard } from '@/components/JobCard';
import { JobListSkeleton } from '@/components/JobCardSkeleton';
import { RecentlyViewed } from '@/components/RecentlyViewed';
import { NotificationBell } from '@/components/NotificationBell';
import { SearchSuggestions } from '@/components/SearchSuggestions';
import { FeedMasterDetail } from '@/components/FeedMasterDetail';
import { FilterSheet, type JobType, type SortBy } from '@/components/FilterSheet';
import { personalizeJobs, useJobs, type JobQuery } from '@/lib/jobs';
import { activeFilterCount, DATE_OPTIONS, TYPE_OPTIONS, type ExperienceLevel } from '@/lib/filters';
import { fetchPreferences, useProfile } from '@/lib/profile';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useLightStatusBarOnFocus } from '@/lib/status-bar';
import { useAppStore } from '@/store/app';
import { useSearchHistory } from '@/store/search';
import { darkColors, fonts, palette, radii, spacing, useTheme } from '@/theme';
import type { Job } from '@/lib/types';

// Module-level stable identities for the feed FlatList — recreating these
// inline on every render defeats JobCard's memoisation and re-renders all rows.
const keyExtractor = (j: Job) => j.id;
const renderJobItem = ({ item }: { item: Job }) => <JobCard job={item} />;
const FeedSeparator = () => <View style={{ height: spacing[3] }} />;

// §5.2: translucent stat tiles on the navy hero band. The third (Profile %)
// takes a soft blue tint; cyan is reserved for AI features, orange is retired.
function HeroStat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={{
        flex: 1,
        paddingVertical: spacing[3],
        paddingHorizontal: spacing[3],
        gap: 2,
        borderRadius: radii.md,
        backgroundColor: accent ? 'rgba(37,99,235,0.24)' : 'rgba(255,255,255,0.08)',
        borderWidth: 1,
        borderColor: accent ? 'rgba(96,165,250,0.40)' : 'rgba(255,255,255,0.14)',
      }}
    >
      <Txt style={{ fontFamily: fonts.displayExtrabold, fontSize: 18, lineHeight: 23, letterSpacing: -0.3, color: accent ? palette.brand200 : palette.white }}>
        {value}
      </Txt>
      <Txt style={{ fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, color: darkColors.fg2 }}>{label}</Txt>
    </View>
  );
}

// The promo says only what the list below really does. Roles carry no
// per-user score: with the "Top match" sort, roles whose skill tags overlap
// the profile's skills get a small boost (personalizeJobs); without skills,
// or with "Most recent", nothing is personalised.
function promoBody(sort: SortBy, hasSkills: boolean): string {
  if (sort !== 'match') return 'Sort by Top match to move roles that use your skills up the list.';
  return hasSkills ? 'Roles that use your skills are moved up the list.' : 'Add your skills and roles that use them move up the list.';
}

function Promo({ sort, hasSkills }: { sort: SortBy; hasSkills: boolean }) {
  // Solid brand background as a base (so it never flashes / overflows white),
  // with the gradient drawn over it in MEASURED pixels — a percentage-sized SVG
  // doesn't fill reliably on Android, which left a white gap on the right.
  const [size, setSize] = useState({ w: 0, h: 0 });
  return (
    <View
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((s) => (s.w === width && s.h === height ? s : { w: width, h: height }));
      }}
      style={[{ borderRadius: radii.lg, overflow: 'hidden', padding: spacing[5], backgroundColor: palette.brand700 }]}
    >
      {size.w > 0 ? (
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="promo" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={palette.brand600} />
              <Stop offset="1" stopColor={palette.navy} />
            </LinearGradient>
          </Defs>
          <Rect width={size.w} height={size.h} fill="url(#promo)" />
          {/* Decorative Match Link rings, bleeding off the right edge. */}
          <Circle cx={size.w - 18} cy={size.h * 0.32} r={44} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={10} />
          <Circle cx={size.w - 62} cy={size.h * 0.78} r={44} fill="none" stroke="rgba(147,197,253,0.22)" strokeWidth={10} />
        </Svg>
      ) : null}
      <Txt variant="eyebrow" color={palette.brand200}>
        Remote roles
      </Txt>
      <Txt
        accessibilityRole="header"
        style={{ fontFamily: fonts.displayExtrabold, fontSize: 18, lineHeight: 24, letterSpacing: -0.3, color: palette.white, marginTop: 6, marginBottom: 4, maxWidth: '82%' }}
      >
        Fresh remote roles
      </Txt>
      <Txt style={{ color: 'rgba(255,255,255,0.86)', fontSize: 14, lineHeight: 20, maxWidth: '82%' }}>
        {promoBody(sort, hasSkills)}
      </Txt>
    </View>
  );
}

export default function Feed() {
  useLightStatusBarOnFocus();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { profile } = useProfile();
  const applied = useAppStore((s) => s.applied);
  const savedCount = useAppStore((s) => s.saved.length);
  const userId = useAppStore((s) => s.userId);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [type, setType] = useState<JobType>('Any');
  const [level, setLevel] = useState<ExperienceLevel>('Any');
  const [sort, setSort] = useState<SortBy>('match');
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [dateLabel, setDateLabel] = useState('Any time');
  const [location, setLocation] = useState('');
  const [debouncedLocation, setDebouncedLocation] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [userSkills, setUserSkills] = useState<string[]>([]);
  const [skillsLoaded, setSkillsLoaded] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const addSearch = useSearchHistory((s) => s.add);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;
    let active = true;
    fetchPreferences(userId)
      .then((p) => {
        if (active) {
          setUserSkills(p.skills);
          setSkillsLoaded(true);
        }
      })
      .catch(() => active && setSkillsLoaded(true));
    return () => {
      active = false;
    };
  }, [userId]);

  // Debounce the text inputs so typing doesn't fire a query per keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedLocation(location.trim()), 350);
    return () => clearTimeout(t);
  }, [location]);

  const postedWithinDays = DATE_OPTIONS.find((o) => o.label === dateLabel)?.days;

  // Server-side query: search + all filters run across the whole table, not just
  // the loaded page (so Home search/filter actually find everything).
  const jobQuery = useMemo((): JobQuery => {
    return {
      text: debouncedQuery || undefined,
      type: TYPE_OPTIONS.find((o) => o.label === type)?.value,
      level: level === 'Any' ? undefined : level,
      workplace: remoteOnly ? 'remote' : undefined,
      location: debouncedLocation || undefined,
      postedWithinDays,
    };
  }, [debouncedQuery, type, level, remoteOnly, debouncedLocation, postedWithinDays]);
  const feed = useJobs(20, jobQuery);

  const showSkillsNudge = isSupabaseConfigured && Boolean(userId) && skillsLoaded && userSkills.length === 0 && !nudgeDismissed;

  // Server already filtered; here we only personalise + optionally re-rank.
  const jobs = useMemo(() => {
    const list: Job[] = personalizeJobs(feed.jobs, userSkills);
    if (sort === 'match') return [...list].sort((a, b) => b.match - a.match);
    return list;
  }, [feed.jobs, userSkills, sort]);

  // Tablet / unfolded foldable → master–detail (hooks above run unconditionally).
  // 672dp clears an unfolded Galaxy Z Fold (~690dp) and tablets, while phones in
  // portrait (~360–430dp) and folded devices (~340dp) stay on the phone layout.
  // useWindowDimensions is reactive, so folding/unfolding switches live.
  if (width >= 672) return <FeedMasterDetail />;

  const firstName = (profile.name || '').trim().split(/\s+/)[0] || 'there';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const appsCount = Object.keys(applied).length;
  const fCount = activeFilterCount(type, level, remoteOnly, postedWithinDays) + (debouncedLocation.trim() ? 1 : 0);
  const resetFilters = () => {
    setType('Any');
    setLevel('Any');
    setSort('match');
    setRemoteOnly(false);
    setDateLabel('Any time');
    setLocation('');
  };

  const header = (
    <View style={{ gap: spacing[4] }}>
      {/* Navy hero band (§5.2): greeting + bell + stat trio + search, bled
          full-width to the screen edges (negative margin cancels the list
          gutter) and rounded at the bottom. */}
      <View
        style={{
          marginHorizontal: -spacing.screenX,
          paddingHorizontal: spacing.screenX,
          paddingTop: insets.top + spacing[3],
          paddingBottom: spacing[5],
          borderBottomLeftRadius: radii.xl,
          borderBottomRightRadius: radii.xl,
          overflow: 'hidden',
          gap: spacing[4],
        }}
      >
        <ResponsiveGradientBackground start={palette.navy} end={palette.navyDeep} />

        {/* greeting */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt style={{ fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: darkColors.fg2 }}>{greeting}</Txt>
            <Txt
              accessibilityRole="header"
              numberOfLines={1}
              style={{ fontFamily: fonts.displayExtrabold, fontSize: 22, lineHeight: 28, letterSpacing: -0.4, color: palette.white, marginTop: 1 }}
            >
              Hi, <Txt style={{ fontFamily: fonts.displayExtrabold, fontSize: 22, lineHeight: 28, color: palette.brand300 }}>{firstName}</Txt>
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3], flexShrink: 0 }}>
            <NotificationBell hero />
            <Avatar initial={(profile.name || profile.email || 'U').charAt(0).toUpperCase()} size={38} online uri={profile.avatarUrl} />
          </View>
        </View>

        {/* stats */}
        <View style={{ flexDirection: 'row', gap: spacing[3] }}>
          <HeroStat value={String(appsCount)} label="Applications" />
          <HeroStat value={String(savedCount)} label="Saved" />
          <HeroStat value={`${profile.completion}%`} label="Profile" accent />
        </View>

      {/* search + filter */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
        <Card style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[3], height: 48, paddingHorizontal: 14, borderRadius: radii.md }}>
          <Search size={18} color={colors.fg4} />
          <TextInput
            accessibilityLabel="Search remote jobs"
            value={query}
            onChangeText={setQuery}
            placeholder="Search remote jobs…"
            placeholderTextColor={colors.fg4}
            returnKeyType="search"
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
            onSubmitEditing={() => {
              setDebouncedQuery(query.trim());
              addSearch(query);
              setSearchFocused(false);
            }}
            style={{ flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.fg1, paddingVertical: 0 }}
          />
          {query.length > 0 ? (
            <Pressable
              hitSlop={14}
              onPress={() => {
                setQuery('');
                setDebouncedQuery('');
              }}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <X size={16} color={colors.fg4} />
            </Pressable>
          ) : null}
        </Card>
        <Pressable
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={fCount > 0 ? `Filter and sort, ${fCount} active` : 'Filter and sort'}
          style={({ pressed }) => [
            { width: 48, height: 48, borderRadius: radii.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
            pressed && { backgroundColor: palette.brand700 },
          ]}
        >
          <SlidersHorizontal size={18} color={palette.white} />
          {fCount > 0 ? (
            <View
              style={{
                position: 'absolute',
                top: -5,
                right: -5,
                minWidth: 20,
                height: 20,
                paddingHorizontal: 4,
                borderRadius: 999,
                // White count on the blue button, ringed in navy to sit on the hero.
                backgroundColor: palette.white,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderColor: palette.navy,
              }}
            >
              <Txt style={{ fontFamily: fonts.displayBold, fontSize: 12, lineHeight: 15, color: palette.navy }}>{fCount}</Txt>
            </View>
          ) : null}
        </Pressable>
      </View>
      </View>

      {searchFocused ? (
        <SearchSuggestions
          onSelect={(q) => {
            setQuery(q);
            addSearch(q);
            setSearchFocused(false);
            Keyboard.dismiss();
          }}
        />
      ) : null}

      {showSkillsNudge ? (
        // Two sibling targets (open preferences, dismiss) inside a tinted
        // panel, so the dismiss button is not nested in the panel's press.
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: radii.lg,
            backgroundColor: colors.primarySoft,
            borderWidth: 1,
            borderColor: colors.infoBorder,
          }}
        >
          <Pressable
            onPress={() => router.push('/profile/preferences')}
            accessibilityRole="button"
            accessibilityLabel="Sharper matches. Add your skills so we can rank roles for you."
            style={({ pressed }) => [
              { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[4], paddingRight: spacing[1], borderRadius: radii.lg - 1 },
              pressed && { opacity: 0.85 },
            ]}
          >
            <View style={{ width: 40, height: 40, borderRadius: radii.md, backgroundColor: colors.bgCard, alignItems: 'center', justifyContent: 'center' }}>
              <Target size={20} color={colors.primaryInk} strokeWidth={1.9} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="cardTitle" color={colors.fg1}>
                Sharper matches
              </Txt>
              <Txt variant="meta" color={colors.fg2}>
                Add your skills so we can rank roles for you.
              </Txt>
            </View>
          </Pressable>
          <Pressable
            onPress={() => setNudgeDismissed(true)}
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
            style={({ pressed }) => [
              { width: 44, height: 44, marginRight: spacing[2], borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
              pressed && { backgroundColor: colors.bgCard },
            ]}
          >
            <X size={18} color={colors.fg3} />
          </Pressable>
        </View>
      ) : null}

      <Promo sort={sort} hasSkills={userSkills.length > 0} />

      {query.trim() === '' ? (
        <Pressable
          onPress={() => router.push('/for-you')}
          accessibilityRole="button"
          accessibilityLabel="For you: the newest open roles"
          style={({ pressed }) => [pressed && { opacity: 0.85 }]}
        >
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[4] }}>
            <View style={{ width: 40, height: 40, borderRadius: radii.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Target size={20} color={colors.primaryInk} strokeWidth={1.9} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="cardTitle" color={colors.fg1}>
                For you
              </Txt>
              <Txt variant="meta" color={colors.fg3}>
                The newest open roles
              </Txt>
            </View>
            <ChevronRight size={18} color={colors.fg4} />
          </Card>
        </Pressable>
      ) : null}

      {query.trim() === '' ? <RecentlyViewed /> : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <FlatList
        data={feed.loading && jobs.length === 0 ? [] : jobs}
        keyExtractor={keyExtractor}
        renderItem={renderJobItem}
        ListHeaderComponent={header}
        ItemSeparatorComponent={FeedSeparator}
        contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingTop: 0, paddingBottom: spacing[10], gap: spacing[4] }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} tintColor={colors.primary} colors={[colors.primary]} />}
        onEndReachedThreshold={0.4}
        onEndReached={feed.loadMore}
        ListEmptyComponent={
          feed.loading ? (
            <JobListSkeleton />
          ) : feed.error ? (
            <EmptyState
              icon={<TriangleAlert size={18} color={colors.warnText} />}
              title="Couldn't load jobs"
              description="Check your connection, then try again."
              action={<TextButton label="Retry" onPress={feed.refresh} />}
            />
          ) : (
            <EmptyState
              icon={<SearchX size={18} color={colors.primaryInk} />}
              title="No roles match your filters"
              description="Try a broader search, or clear the filters to see every role."
              action={
                <TextButton
                  label="Reset filters"
                  onPress={() => {
                    setQuery('');
                    resetFilters();
                  }}
                />
              }
            />
          )
        }
        ListFooterComponent={
          feed.hasMore && jobs.length > 0 && !feed.loading ? (
            <View style={{ paddingVertical: spacing[5] }}>
              <ActivityIndicator color={colors.fg4} />
            </View>
          ) : null
        }
      />
      <FilterSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        type={type}
        setType={setType}
        level={level}
        setLevel={setLevel}
        sort={sort}
        setSort={setSort}
        remoteOnly={remoteOnly}
        setRemoteOnly={setRemoteOnly}
        dateLabel={dateLabel}
        setDateLabel={setDateLabel}
        location={location}
        setLocation={setLocation}
        onReset={resetFilters}
      />
    </View>
  );
}
