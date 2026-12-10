import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Sheet, H2, P, B, Button } from '../components/ui';
import { useApp } from '../lib/store';
import { fonts } from '../lib/theme';

export default function Help() {
  const { colors } = useApp();
  const ex: [string, 'g' | 'y' | 'x'][] = [['ر', 'g'], ['ح', 'y'], ['ب', 'x']];
  const legend: Record<string, string> = { g: 'is in the root, in the right spot.', y: 'is in the root, in another spot.', x: 'is not in the root.' };
  return (
    <Sheet testID="help-sheet">
      <H2>How to play</H2>
      <P>
        Most Arabic words in the Quran grow from a <B>root</B> of three letters. The root <Text style={[styles.ar, { color: colors.ink }]}>ك ت ب</Text> (k-t-b) gives <Text style={{ fontStyle: 'italic' }}>kitāb</Text> “book”, <Text style={{ fontStyle: 'italic' }}>kātib</Text> “writer” and <Text style={{ fontStyle: 'italic' }}>maktūb</Text> “written”.
      </P>
      <P>Guess today's root in six tries. Arabic reads right to left, so the first letter is on the right.</P>
      <View style={styles.example}>
        {ex.map(([l, m]) => (
          <View key={l} style={[styles.t, { backgroundColor: colors[m] }]}><Text style={styles.tl}>{l}</Text></View>
        ))}
      </View>
      {ex.map(([l, m]) => (
        <View key={l} style={styles.legend}>
          <View style={[styles.sw, { backgroundColor: colors[m] }]} />
          <Text style={[styles.lgL, { color: colors.ink }]}>{l}</Text>
          <P style={{ flex: 1 }}>{legend[m]}</P>
        </View>
      ))}
      <P>
        Each guess must be a real root from the Quran. Hamza forms (أ إ ؤ ئ) are all typed as <Text style={styles.ar}>ء</Text>. Each key shows its sound to help you if you're still learning the letters.
      </P>
      <P>When you finish, you'll hear the ayah where today's root appears. There's a new Qurdle every day at midnight.</P>
      <Button testID="help-close" title="Let's play" onPress={() => router.back()} style={{ marginTop: 6 }} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  ar: { fontFamily: fonts.arabicBold, fontSize: 17, lineHeight: 23 },
  example: { flexDirection: 'row-reverse', gap: 6, justifyContent: 'center', marginVertical: 6 },
  t: { width: 52, height: 52, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  tl: { fontFamily: fonts.arabicBold, fontSize: 28, color: '#fff', lineHeight: 54 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sw: { width: 20, height: 20, borderRadius: 5 },
  lgL: { fontFamily: fonts.arabicBold, fontSize: 22, width: 22, textAlign: 'center' },
});
