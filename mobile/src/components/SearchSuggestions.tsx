// src/components/SearchSuggestions.tsx — recent + popular search terms, shown
// under the feed search field when it's focused. Every control is at least
// 44pt in the layout itself (Android delivers no touches to hitSlop outside a
// parent's bounds); the chips draw a 36pt pill inside a 44pt pressable.
import React from 'react';
import { Pressable, View } from 'react-native';
import { Clock, Search, X } from 'lucide-react-native';
import { Card, Txt } from './ui';
import { useSearchHistory } from '@/store/search';
import { fonts, spacing, touch, useTheme } from '@/theme';

const POPULAR = ['React', 'Python', 'Design', 'Marketing', 'DevOps', 'Senior', 'Remote'];

export function SearchSuggestions({ onSelect }: { onSelect: (q: string) => void }) {
  const { colors } = useTheme();
  const recent = useSearchHistory((s) => s.recent);
  const remove = useSearchHistory((s) => s.remove);
  const clear = useSearchHistory((s) => s.clear);

  return (
    <Card style={{ padding: spacing[3], gap: spacing[4] }}>
      {recent.length > 0 ? (
        <View style={{ gap: spacing[2] }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt variant="eyebrow" color={colors.fg4}>
              Recent
            </Txt>
            <Pressable
              onPress={clear}
              accessibilityRole="button"
              accessibilityLabel="Clear recent searches"
              style={{ minHeight: touch.min, minWidth: touch.min, alignItems: 'flex-end', justifyContent: 'center' }}
            >
              <Txt variant="meta" color={colors.brandStrong} style={{ fontFamily: fonts.displaySemibold }}>
                Clear
              </Txt>
            </Pressable>
          </View>
          {recent.map((term) => (
            <View key={term} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: touch.min }}>
              <Clock size={15} color={colors.fg4} />
              <Pressable
                style={{ flex: 1, minHeight: touch.min, justifyContent: 'center' }}
                onPress={() => onSelect(term)}
                accessibilityRole="button"
                accessibilityLabel={`Search ${term}`}
              >
                <Txt color={colors.fg1} style={{ fontSize: 15, lineHeight: 20 }} numberOfLines={1}>
                  {term}
                </Txt>
              </Pressable>
              <Pressable
                style={{ width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' }}
                onPress={() => remove(term)}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${term} from recent searches`}
              >
                <X size={15} color={colors.fg4} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ gap: spacing[2] }}>
        <Txt variant="eyebrow" color={colors.fg4}>
          Popular
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing[2], rowGap: 0 }}>
          {POPULAR.map((term) => (
            <Pressable
              key={term}
              onPress={() => onSelect(term)}
              accessibilityRole="button"
              accessibilityLabel={`Search ${term}`}
              style={{ height: touch.min, justifyContent: 'center' }}
            >
              {({ pressed }) => (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    height: 36,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: pressed ? colors.primary : colors.border2,
                    backgroundColor: pressed ? colors.primarySoft : colors.bgCard,
                  }}
                >
                  <Search size={13} color={colors.fg4} />
                  <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 13, color: colors.fg2 }}>{term}</Txt>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      </View>
    </Card>
  );
}
