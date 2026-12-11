import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '../components/Motion';
import { router } from 'expo-router';
import { Sheet, H2, P, Button } from '../components/ui';
import { useApp } from '../lib/store';
import { dateForPuzzle } from '../lib/game';
import { fonts } from '../lib/theme';

export default function Archive() {
  const { today, data, colors } = useApp();
  const todayRes = data.day === today && data.game?.done ? { won: data.game.won, tries: data.game.guesses.length } : null;
  const go = (href: string) => router.dismissTo(href as never);
  const cells = [];
  for (let n = today; n >= 1; n--) {
    const res = n === today ? todayRes : data.archive[n];
    const label = res ? (res.won ? `${res.tries}/6` : 'X/6') : n === today ? 'Today' : 'Play';
    const bg = res ? (res.won ? colors.g : colors.x) : colors.card;
    const fg = res ? '#fff' : colors.ink;
    const date = dateForPuzzle(n).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    cells.push(
      <PressableScale
        key={n}
        testID={`arc-${n}`}
        accessibilityRole="button"
        accessibilityLabel={`Qurdle ${n}, ${date}, ${label}`}
        onPress={() => go(n === today ? '/' : `/?n=${n}`)}
        pressedScale={0.93}
        style={[styles.cell, { backgroundColor: bg, borderColor: res ? bg : n === today ? colors.ink : colors.tileLine }]}
      >
        <Text style={[styles.n, { color: fg }]}>#{n}</Text>
        <Text style={[styles.l, { color: fg }]}>{label}</Text>
        <Text style={[styles.d, { color: res ? 'rgba(255,255,255,0.85)' : colors.inkSoft }]}>{date}</Text>
      </PressableScale>,
    );
  }
  return (
    <Sheet testID="archive-sheet">
      <H2>Past puzzles</H2>
      <P soft>Replay any earlier Qurdle. Archive rounds don't change your streak.</P>
      <View style={styles.grid}>{cells}</View>
      <Button title="Play a random practice root" kind="secondary" onPress={() => go(`/?practice=${Date.now()}`)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 6 },
  cell: { width: '23%', flexGrow: 1, maxWidth: '24%', aspectRatio: 0.92, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', gap: 1 },
  n: { fontFamily: fonts.display, fontSize: 19, letterSpacing: -0.3 },
  l: { fontFamily: fonts.semibold, fontSize: 12 },
  d: { fontFamily: fonts.body, fontSize: 10, marginTop: 2 },
});
