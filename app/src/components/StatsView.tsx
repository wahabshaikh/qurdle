import { StyleSheet, Text, View } from 'react-native';
import { useApp } from '../lib/store';
import { currentStreak } from '../lib/game';
import { fonts } from '../lib/theme';
import { H3 } from './ui';

export function StatsView({ highlight }: { highlight?: number }) {
  const { data, colors, today } = useApp();
  const s = data.stats;
  const max = Math.max(1, ...s.dist);
  const cells: [string | number, string][] = [
    [s.played, 'Played'],
    [s.played ? Math.round((s.wins / s.played) * 100) : 0, 'Win %'],
    [currentStreak(s, today), 'Current streak'],
    [s.best, 'Max streak'],
  ];
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.row}>
        {cells.map(([v, l]) => (
          <View key={l} style={styles.cell} accessible accessibilityLabel={`${l}: ${v}`}>
            <Text style={[styles.big, { color: colors.ink }]}>{v}</Text>
            <Text style={[styles.small, { color: colors.inkSoft }]}>{l}</Text>
          </View>
        ))}
      </View>
      <H3>Guess distribution</H3>
      <View style={{ gap: 5 }}>
        {s.dist.map((count, i) => (
          <View key={i} style={styles.distRow} accessible accessibilityLabel={`${i + 1} guesses: ${count}`}>
            <Text style={[styles.distN, { color: colors.ink }]}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <View
                style={[
                  styles.bar,
                  { width: `${8 + (count / max) * 88}%`, backgroundColor: highlight === i + 1 ? colors.g : colors.x },
                ]}
              >
                <Text style={styles.barText}>{count}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: { flex: 1, alignItems: 'center' },
  big: { fontFamily: fonts.bold, fontSize: 30, fontVariant: ['tabular-nums'] },
  small: { fontFamily: fonts.body, fontSize: 12, textAlign: 'center' },
  distRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  distN: { fontFamily: fonts.semibold, width: 12, fontSize: 14 },
  bar: { borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2, alignItems: 'flex-end', minWidth: 26 },
  barText: { fontFamily: fonts.bold, color: '#fff', fontSize: 13 },
});
