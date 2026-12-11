import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useApp } from '../lib/store';
import { currentStreak } from '../lib/game';
import { fonts } from '../lib/theme';
import { H3 } from './ui';

function Bar({ count, max, i, full, highlight, animate }: { count: number; max: number; i: number; full: number; highlight: boolean; animate?: boolean }) {
  const { colors } = useApp();
  const min = 30;
  const target = full ? Math.max(min, min + (count / max) * (full - min)) : min;
  const w = useSharedValue(animate ? min : target);
  useEffect(() => {
    w.set(animate ? withDelay(300 + i * 60, withTiming(target, { duration: 520, easing: Easing.out(Easing.cubic) })) : target);
  }, [target, animate, i, w]);
  const style = useAnimatedStyle(() => ({ width: w.get() }));
  const bg = highlight ? colors.g : count ? colors.x : colors.tileLine;
  return (
    <Animated.View style={[styles.bar, { backgroundColor: bg }, style]}>
      <Text style={[styles.barText, { color: count || highlight ? '#fff' : colors.inkSoft }]}>{count}</Text>
    </Animated.View>
  );
}

export function StatsView({ highlight, animate }: { highlight?: number; animate?: boolean }) {
  const { data, colors, today } = useApp();
  const [full, setFull] = useState(0);
  const s = data.stats;
  const max = Math.max(1, ...s.dist);
  const cells: [string | number, string][] = [
    [s.played, 'Played'],
    [s.played ? Math.round((s.wins / s.played) * 100) : 0, 'Win %'],
    [currentStreak(s, today), 'Streak'],
    [s.best, 'Best streak'],
  ];
  return (
    <View style={{ gap: 12 }}>
      <View style={[styles.row, { backgroundColor: colors.card }]}>
        {cells.map(([v, l]) => (
          <View key={l} style={styles.cell} accessible accessibilityLabel={`${l}: ${v}`}>
            <Text style={[styles.big, { color: colors.ink }]}>{v}</Text>
            <Text style={[styles.small, { color: colors.inkSoft }]}>{l}</Text>
          </View>
        ))}
      </View>
      <H3>Guess distribution</H3>
      <View style={{ gap: 6 }} onLayout={(e) => setFull(e.nativeEvent.layout.width - 22)}>
        {s.dist.map((count, i) => (
          <View key={i} style={styles.distRow} accessible accessibilityLabel={`${i + 1} guesses: ${count}`}>
            <Text style={[styles.distN, { color: colors.inkSoft }]}>{i + 1}</Text>
            <Bar count={count} max={max} i={i} full={full} highlight={highlight === i + 1} animate={animate} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', borderRadius: 18, paddingVertical: 14, paddingHorizontal: 6 },
  cell: { flex: 1, alignItems: 'center', gap: 2 },
  big: { fontFamily: fonts.display, fontSize: 30, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  small: { fontFamily: fonts.medium, fontSize: 12, textAlign: 'center' },
  distRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  distN: { fontFamily: fonts.bold, width: 12, fontSize: 14, textAlign: 'center' },
  bar: { borderRadius: 7, paddingHorizontal: 9, height: 24, alignItems: 'flex-end', justifyContent: 'center' },
  barText: { fontFamily: fonts.bold, fontSize: 13, fontVariant: ['tabular-nums'] },
});
