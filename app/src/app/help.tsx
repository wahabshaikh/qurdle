import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Sheet, H2, P, B, Button } from '../components/ui';
import { Tile } from '../components/Tile';
import { useApp } from '../lib/store';
import { fonts } from '../lib/theme';

export default function Help() {
  const { colors } = useApp();
  const ex: [string, 'g' | 'y' | 'x'][] = [['ر', 'g'], ['ح', 'y'], ['ب', 'x']];
  const legend: Record<string, string> = { g: 'In the root, in the right spot', y: 'In the root, but in another spot', x: 'Not in the root' };
  return (
    <Sheet testID="help-sheet">
      <H2>How to play</H2>
      <P>
        Most Arabic words in the Quran grow from a <B>root</B> of three letters. The root <Text style={[styles.ar, { color: colors.ink }]}>ك ت ب</Text> (k-t-b) gives <Text style={{ fontStyle: 'italic' }}>kitāb</Text> “book”, <Text style={{ fontStyle: 'italic' }}>kātib</Text> “writer” and <Text style={{ fontStyle: 'italic' }}>maktūb</Text> “written”.
      </P>
      <P>Guess today's root in six tries. Arabic reads right to left, so the first letter is on the right.</P>
      <View style={[styles.exampleCard, { backgroundColor: colors.card }]}>
        <View style={styles.example}>
          {ex.map(([l, m], i) => (
            <Tile key={l} letter={l} mark={m} size={56} revealDelay={350 + i * 260} />
          ))}
        </View>
        {ex.map(([l, m]) => (
          <View key={l} style={styles.legend}>
            <View style={[styles.sw, { backgroundColor: colors[m] }]}>
              <Text style={styles.swL}>{l}</Text>
            </View>
            <Text style={[styles.lgText, { color: colors.ink }]}>{legend[m]}</Text>
          </View>
        ))}
      </View>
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
  exampleCard: { borderRadius: 20, padding: 18, gap: 12, marginVertical: 4 },
  example: { flexDirection: 'row-reverse', gap: 7, justifyContent: 'center', marginBottom: 4 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sw: { width: 30, height: 30, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  swL: { fontFamily: fonts.arabicBold, fontSize: 17, lineHeight: 30, color: '#fff', includeFontPadding: false },
  lgText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, flex: 1 },
});
