import { memo, useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { KEYS, type Mark } from '../lib/game';
import { useApp } from '../lib/store';
import { fonts, radius } from '../lib/theme';
import { BackspaceIcon, EnterIcon } from './Icons';

type Props = { states: Record<string, Mark>; onKey: (k: string) => void; width: number; keyHeight: number; ready: boolean };

const ROWS = [KEYS.slice(0, 10), KEYS.slice(10, 20), KEYS.slice(20)];
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const SPRING = { damping: 16, stiffness: 520, mass: 0.5 };

type KeyProps = {
  bg: string; width: number; height: number; onPress: () => void; onLongPress?: () => void;
  testID: string; label: string; children: ReactNode;
};

/** One key: shrinks under the finger and fades to its new colour after a guess. */
function Key({ bg, width, height, onPress, onLongPress, testID, label, children }: KeyProps) {
  const scale = useSharedValue(1);
  const color = useSharedValue(bg);
  useEffect(() => {
    color.set(withTiming(bg, { duration: 260 }));
  }, [bg, color]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }], backgroundColor: color.get() }));
  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => { scale.set(withSpring(0.9, SPRING)); }}
      onPressOut={() => { scale.set(withSpring(1, SPRING)); }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.key, { width, height }, anim]}
    >
      {children}
    </AnimatedPressable>
  );
}

export const Keyboard = memo(function Keyboard({ states, onKey, width, keyHeight, ready }: Props) {
  const { colors, settings } = useApp();
  const gap = 5;
  const keyW = Math.floor((width - gap * 9) / 10);
  const wideW = Math.floor((width - gap * 9 - keyW * 8) / 2);
  const letterSize = Math.min(23, keyW * 0.7);

  const letter = ([l, t]: readonly [string, string]) => {
    const st = states[l];
    const bg = st === 'x' ? colors.keyX : st ? colors[st] : colors.key;
    const fg = st === 'x' ? colors.inkSoft : st ? colors.onMark : colors.ink;
    return (
      <Key
        key={l}
        testID={`key-${t}`}
        label={`${l}, ${t}${st === 'g' ? ', correct' : st === 'y' ? ', in the root' : st === 'x' ? ', not in the root' : ''}`}
        onPress={() => onKey(l)}
        bg={bg}
        width={keyW}
        height={keyHeight}
      >
        <Text style={[styles.l, { color: fg, fontSize: letterSize, marginTop: settings.translit ? -12 : 0 }]}>{l}</Text>
        {settings.translit ? (
          <Text style={[styles.t, { color: st ? fg : colors.keyT, opacity: st === 'x' ? 0.7 : 1 }]}>{t}</Text>
        ) : null}
      </Key>
    );
  };

  return (
    <View style={{ gap: 7 }} accessibilityLabel="Arabic keyboard">
      {ROWS.map((row, i) => (
        <View key={i} style={[styles.row, { gap }]}>
          {i === 2 ? (
            <Key testID="key-enter" label="Enter" onPress={() => onKey('enter')} bg={ready ? colors.ink : colors.key} width={wideW} height={keyHeight}>
              {wideW >= 52 ? (
                <Text style={[styles.wide, { color: ready ? colors.bg : colors.ink }]}>Enter</Text>
              ) : (
                <EnterIcon color={ready ? colors.bg : colors.ink} size={22} />
              )}
            </Key>
          ) : null}
          {row.map(letter)}
          {i === 2 ? (
            <Key testID="key-back" label="Delete" onPress={() => onKey('back')} onLongPress={() => onKey('clear')} bg={colors.key} width={wideW} height={keyHeight}>
              <BackspaceIcon color={colors.ink} size={24} />
            </Key>
          ) : null}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  // Right to left, like an Arabic keyboard: ء sits top right.
  row: { flexDirection: 'row-reverse', justifyContent: 'center' },
  key: { borderRadius: radius.key, alignItems: 'center', justifyContent: 'center' },
  l: { fontFamily: fonts.arabicBold, lineHeight: 34, includeFontPadding: false },
  t: { fontFamily: fonts.semibold, fontSize: 10, position: 'absolute', bottom: 4, letterSpacing: 0.2 },
  wide: { fontFamily: fonts.bold, fontSize: 14, letterSpacing: 0.2 },
});
