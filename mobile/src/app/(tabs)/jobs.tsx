// src/app/(tabs)/jobs.tsx — browse every remote role. Same live feed as Home,
// but a plain searchable / filterable list (no dashboard chrome), defaulting to
// the most recent roles. Reuses useJobs + JobCard + FilterSheet.
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookmarkPlus, Search, SearchX, SlidersHorizontal, TriangleAlert, X } from 'lucide-react-native';
import { Card, Chip, EmptyState, TextButton, Txt } from '@/components/ui';
import { JobCard } from '@/components/JobCard';
import { JobListSkeleton } from '@/components/JobCardSkeleton';
import { SearchSuggestions } from '@/components/SearchSuggestions';
import { FilterSheet, type JobType, type SortBy } from '@/components/FilterSheet';
import { useJobs, type JobQuery } from '@/lib/jobs';
import { activeFilterCount, CATEGORY_OPTIONS, DATE_OPTIONS, TYPE_OPTIONS, type ExperienceLevel, type WorkplaceFilter } from '@/lib/filters';
import { extraFilters, isEmptySearch, sameCriteria, searchLabel, type SearchCriteria } from '@/lib/saved-search';
import { useSearchHistory } from '@/store/search';
import { useSavedSearches } from '@/store/saved-searches';
import { fonts, palette, radii, shadows, spacing, touch, useTheme } from '@/theme';
import type { Job } from '@/lib/types';

// Stable identities for the feed FlatList (see JobCard memoisation note).
const keyExtractor = (j: Job) => j.id;
const renderJobItem = ({ item }: { item: Job }) => <JobCard job={item} />;
const FeedSeparator = () => <View style={{ height: spacing[3] }} />;

// Category chips mirror the full DB category set (see CATEGORY_OPTIONS).
const CATEGORY_LABELS = CATEGORY_OPTIONS.map((o) => o.label);

export default function Jobs() {
  const { colors } = useTheme();

  // One category label (empty = "All"). Stored as an array to retain saved
  // lowercase DB values when building the query.
  const [categories, setCategories] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [type, setType] = useState<JobType>('Any');
  const [level, setLevel] = useState<ExperienceLevel>('Any');
  const [sort, setSort] = useState<SortBy>('recent');
  const [workplace, setWorkplace] = useState<WorkplaceFilter>('all');
  const [dateLabel, setDateLabel] = useState('Any time');
  const [location, setLocation] = useState('');
  const [debouncedLocation, setDebouncedLocation] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const addSearch = useSearchHistory((s) => s.add);
  const savedSearches = useSavedSearches((s) => s.items);
  const addSavedSearch = useSavedSearches((s) => s.add);
  const removeSavedSearch = useSavedSearches((s) => s.remove);

  // Debounce the text inputs so typing doesn't fire a query per keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedLocation(location.trim()), 350);
    return () => clearTimeout(t);
  }, [location]);

  const toggleCategory = (label: string) =>
    setCategories((prev) => (prev.includes(label) ? [] : [label]));

  const postedWithinDays = DATE_OPTIONS.find((o) => o.label === dateLabel)?.days;
  const categoryValues = useMemo(
    () => categories.map((l) => CATEGORY_OPTIONS.find((o) => o.label === l)?.value).filter((v): v is string => Boolean(v)),
    [categories],
  );

  // Server-side query: filters run across the whole table, not just the page.
  const jobQuery: JobQuery = useMemo(
    () => ({
      text: debouncedQuery || undefined,
      categories: categoryValues.length ? categoryValues : undefined,
      type: TYPE_OPTIONS.find((o) => o.label === type)?.value,
      level: level === 'Any' ? undefined : level,
      workplace,
      location: debouncedLocation || undefined,
      postedWithinDays,
    }),
    [debouncedQuery, categoryValues, type, level, workplace, debouncedLocation, postedWithinDays],
  );

  const feed = useJobs(20, jobQuery);

  // Only client-side step left is the optional "Top match" re-ordering of the
  // loaded page (match is computed client-side from the user's skills).
  const jobs = useMemo(() => {
    if (sort === 'match') return [...feed.jobs].sort((a, b) => b.match - a.match);
    return feed.jobs;
  }, [feed.jobs, sort]);

  const fCount =
    activeFilterCount(type, level, workplace !== 'all', postedWithinDays) + (debouncedLocation.trim() ? 1 : 0) + categories.length;
  const resetSheet = () => {
    setType('Any');
    setLevel('Any');
    setSort('recent');
    setWorkplace('all');
    setDateLabel('Any time');
    setLocation('');
  };
  const resetAll = () => {
    setCategories([]);
    setQuery('');
    resetSheet();
  };

  // Saved searches persist the category list as a comma-joined string.
  const criteria: SearchCriteria = { query, category: categories.join(', '), type, level, sort, workplace, location, date: dateLabel };
  const canSave = !isEmptySearch(criteria) && !savedSearches.some((s) => sameCriteria(s, criteria));
  const applySaved = (s: SearchCriteria) => {
    setQuery(s.query);
    setCategories(s.category ? s.category.split(', ').filter(Boolean) : []);
    setType(s.type as JobType);
    setLevel(s.level as ExperienceLevel);
    setSort(s.sort as SortBy);
    const extra = extraFilters(s);
    setWorkplace(extra.workplace as WorkplaceFilter);
    setDateLabel(extra.date);
    setLocation(extra.location);
  };

  const header = (
    <View style={{ gap: spacing[4], paddingTop: spacing[2] }}>
      <View>
        <Txt variant="screenTitle">Jobs</Txt>
        <Txt variant="meta" color={colors.fg3} style={{ marginTop: 2 }}>
          Browse roles by location and work arrangement
        </Txt>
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
              setDebouncedQuery(query.trim()); // search now, don't wait for debounce
              addSearch(query);
              setSearchFocused(false);
            }}
            style={{ flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.fg1, paddingVertical: 0 }}
          />
        </Card>
        <Pressable
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={fCount > 0 ? `Filter and sort, ${fCount} active` : 'Filter and sort'}
          style={({ pressed }) => [
            { width: 48, height: 48, borderRadius: radii.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
            shadows.xs,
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
                // The inverse pair (navy/white, flipped in dark) so the count
                // stands apart from the blue button in both themes.
                backgroundColor: colors.inverse,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderColor: colors.bgApp,
              }}
            >
              <Txt style={{ fontFamily: fonts.displayBold, fontSize: 12, lineHeight: 15, color: colors.onInverse }}>{fCount}</Txt>
            </View>
          ) : null}
        </Pressable>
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

      {/* category chips (multi-select; "All" clears the selection) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing[2], rowGap: 0 }}>
        {CATEGORY_LABELS.map((f) => {
          const active = f === 'All' ? categories.length === 0 : categories.includes(f);
          return <Chip key={f} label={f} active={active} onPress={() => (f === 'All' ? setCategories([]) : toggleCategory(f))} />;
        })}
      </View>

      {/* saved searches. Each control is a 44pt-tall pressable that draws a
          36pt pill inside it, so the whole touch target is part of the layout
          (Android delivers no touches to hitSlop outside a parent's bounds).
          The -4pt top margin keeps the visual gap above the row as it was;
          there is none at the bottom, where it would push the lower 4pt of
          each target outside the header (this row is its last child). */}
      {savedSearches.length > 0 || canSave ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ marginTop: -4 }}
          contentContainerStyle={{ gap: spacing[2], paddingRight: spacing[2] }}
        >
          {canSave ? (
            <Pressable
              onPress={() => addSavedSearch(criteria)}
              accessibilityRole="button"
              accessibilityLabel="Save this search"
              style={{ height: touch.min, justifyContent: 'center' }}
            >
              {({ pressed }) => (
                <View
                  style={[
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      height: 36,
                      paddingHorizontal: spacing[3],
                      borderRadius: radii.pill,
                      backgroundColor: colors.primarySoft,
                      borderWidth: 1,
                      borderColor: colors.infoBorder,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <BookmarkPlus size={14} color={colors.primaryInk} />
                  <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 12.5, color: colors.primaryInk }}>Save search</Txt>
                </View>
              )}
            </Pressable>
          ) : null}
          {savedSearches.map((s) => (
            // Two sibling buttons share one pill. The pill is drawn behind
            // them; apply and remove each fill the full 44pt height, and
            // remove is a 44pt square with a 32pt pressed circle.
            <View key={s.id} style={{ flexDirection: 'row', alignItems: 'stretch', height: touch.min }}>
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 4,
                  bottom: 4,
                  left: 0,
                  right: 0,
                  borderRadius: radii.pill,
                  backgroundColor: colors.bgCard,
                  borderWidth: 1,
                  borderColor: colors.border2,
                }}
              />
              <Pressable
                onPress={() => applySaved(s)}
                accessibilityRole="button"
                accessibilityLabel={`Apply saved search: ${searchLabel(s)}`}
                style={{ justifyContent: 'center' }}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      {
                        height: 34,
                        justifyContent: 'center',
                        marginLeft: 1,
                        paddingLeft: spacing[3] - 1,
                        paddingRight: spacing[1],
                        borderTopLeftRadius: radii.pill,
                        borderBottomLeftRadius: radii.pill,
                      },
                      pressed && { backgroundColor: colors.bgSection },
                    ]}
                  >
                    <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 12.5, color: colors.fg2 }} numberOfLines={1}>
                      {searchLabel(s)}
                    </Txt>
                  </View>
                )}
              </Pressable>
              <Pressable
                onPress={() => removeSavedSearch(s.id)}
                accessibilityRole="button"
                accessibilityLabel={`Remove saved search: ${searchLabel(s)}`}
                style={{ width: touch.min, alignItems: 'center', justifyContent: 'center' }}
              >
                {({ pressed }) => (
                  <View
                    style={[
                      { width: 32, height: 32, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
                      pressed && { backgroundColor: colors.bgSection },
                    ]}
                  >
                    <X size={12} color={colors.fg4} />
                  </View>
                )}
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <FlatList
        // Keep the current list visible while a filter/search refetches; only
        // blank to skeletons when we have nothing yet.
        data={feed.loading && jobs.length === 0 ? [] : jobs}
        keyExtractor={keyExtractor}
        renderItem={renderJobItem}
        ListHeaderComponent={header}
        ItemSeparatorComponent={FeedSeparator}
        contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingTop: spacing[1], paddingBottom: spacing[10], gap: spacing[4] }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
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
              title="No roles match your search"
              description="Try fewer categories or a broader search, or reset to see every role."
              action={<TextButton label="Reset filters" onPress={resetAll} />}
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
        workplace={workplace}
        setWorkplace={setWorkplace}
        dateLabel={dateLabel}
        setDateLabel={setDateLabel}
        location={location}
        setLocation={setLocation}
        onReset={resetSheet}
      />
    </SafeAreaView>
  );
}
