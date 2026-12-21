import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { KEYS, type Mark } from '../lib/game';
import { useApp } from '../lib/store';
import { fonts } from '../lib/theme';

type Props = { states: Record<string, Mark>; onKey: (k: string) => void; width: number; keyHeight: number };

const ROWS = [KEYS.slice(0, 10), KEYS.slice(10, 20), KEYS.slice(20)];

export const Keyboard = memo(function Keyboard({ states, onKey, width, keyHeight }: Props) {
  const { colors, settings } = useApp();
  const gap = 5;
  const keyW = Math.floor((width - gap * 9) / 10);
  const wideW = Math.floor((width - gap * 9 - keyW * 8) / 2);

  const letter = ([l, t]: readonly [string, string]) => {
    const st = states[l];
    const bg = st ? colors[st] : colors.key;
    const fg = st ? colors.onMark : colors.ink;
    return (
      <Pressable
        key={l}
        testID={`key-${t}`}
        accessibilityRole="button"
        accessibilityLabel={`${l}, ${t}${st === 'g' ? ', correct' : st === 'y' ? ', in the root' : st === 'x' ? ', not in the root' : ''}`}
        onPress={() => onKey(l)}
        style={({ pressed }) => [styles.key, { width: keyW, height: keyHeight, backgroundColor: st === 'x' ? colors.keyX : bg, transform: [{ scale: pressed ? 0.95 : 1 }] }]}
      >
        <Text style={[styles.l, { color: st === 'x' ? colors.inkSoft : fg, fontSize: Math.min(22, keyW * 0.68), marginTop: settings.translit ? -14 : 0 }]}>{l}</Text>
        {settings.translit ? (
          <Text style={[styles.t, { color: st ? (st === 'x' ? colors.inkSoft : fg) : colors.keyT }]}>{t}</Text>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={{ gap: 7 }} accessibilityLabel="Arabic keyboard">
      {ROWS.map((row, i) => (
        <View key={i} style={[styles.row, { gap }]}>
          {i === 2 ? (
            <Pressable
              testID="key-enter"
              accessibilityRole="button"
              accessibilityLabel="Enter"
              onPress={() => onKey('enter')}
              style={({ pressed }) => [styles.key, { width: wideW, height: keyHeight, backgroundColor: colors.key, transform: [{ scale: pressed ? 0.95 : 1 }] }]}
            >
              <Text style={[styles.wide, { color: colors.ink }]}>Enter</Text>
            </Pressable>
          ) : null}
          {row.map(letter)}
          {i === 2 ? (
            <Pressable
              testID="key-back"
              accessibilityRole="button"
              accessibilityLabel="Delete"
              onPress={() => onKey('back')}
              onLongPress={() => onKey('clear')}
              style={({ pressed }) => [styles.key, { width: wideW, height: keyHeight, backgroundColor: colors.key, transform: [{ scale: pressed ? 0.95 : 1 }] }]}
            >
              <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinejoin="round">
                <Path d="M21 12l-6-7H3v14h12z" />
                <Path d="M14 9l-5 6M9 9l5 6" />
              </Svg>
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  // Right to left, like an Arabic keyboard: ء sits top right.
  row: { flexDirection: 'row-reverse', justifyContent: 'center' },
  key: { borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  l: { fontFamily: fonts.arabicBold, lineHeight: 34, includeFontPadding: false },
  t: { fontFamily: fonts.medium, fontSize: 10, position: 'absolute', bottom: 3 },
  wide: { fontFamily: fonts.semibold, fontSize: 13 },
});
