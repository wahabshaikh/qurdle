import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text } from 'react-native';
import { useApp } from '../lib/store';
import { fonts } from '../lib/theme';
import { TRANSLIT, type Mark } from '../lib/game';
import { haptic } from '../lib/haptics';

const LABEL: Record<Mark, string> = { g: 'correct', y: 'in the root, wrong spot', x: 'not in the root' };

type Props = {
  letter?: string;
  mark?: Mark;
  size: number;
  /** Flip in with this delay (ms) when the mark first appears. */
  revealDelay?: number;
  bounceDelay?: number;
};

export function Tile({ letter, mark, size, revealDelay, bounceDelay }: Props) {
  const { colors } = useApp();
  const flip = useRef(new Animated.Value(mark && revealDelay === undefined ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const bounce = useRef(new Animated.Value(0)).current;
  const shown = useRef(!!mark && revealDelay === undefined);

  // Pop when a letter is typed.
  const prevLetter = useRef(letter);
  useEffect(() => {
    if (letter && !prevLetter.current && !mark) {
      pop.setValue(1.12);
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 40, bounciness: 8 }).start();
    }
    prevLetter.current = letter;
  }, [letter, mark, pop]);

  // Flip to reveal the colour.
  useEffect(() => {
    if (mark && revealDelay !== undefined && !shown.current) {
      flip.setValue(0);
      Animated.sequence([
        Animated.delay(revealDelay),
        Animated.timing(flip, { toValue: 0.5, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start(() => {
        shown.current = true;
        haptic.tile();
        Animated.timing(flip, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      });
    }
    if (!mark) {
      shown.current = false;
      flip.setValue(0);
    }
  }, [mark, revealDelay, flip]);

  useEffect(() => {
    if (bounceDelay === undefined) return;
    Animated.sequence([
      Animated.delay(bounceDelay),
      Animated.timing(bounce, { toValue: -18, duration: 140, useNativeDriver: true }),
      Animated.spring(bounce, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 14 }),
    ]).start();
  }, [bounceDelay, bounce]);

  const rotateX = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '90deg', '0deg'] });
  // Colour switches at the halfway point of the flip.
  const revealed = flip.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: [0, 0, 1, 1] });

  const markColor = mark ? colors[mark] : 'transparent';
  const label = letter ? `${letter} (${TRANSLIT[letter] ?? ''})${mark ? `, ${LABEL[mark]}` : ''}` : 'empty';

  return (
    <Animated.View
      accessible
      accessibilityLabel={label}
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderColor: mark && shown.current ? markColor : letter ? colors.tileFilled : colors.tileLine,
          backgroundColor: colors.bg,
          transform: [{ translateY: bounce }, { scale: pop }, { perspective: 600 }, { rotateX }],
        },
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: markColor, opacity: revealed }]} />
      <Animated.Text
        style={[
          styles.letter,
          {
            fontSize: size * 0.56,
            lineHeight: size * 1.05,
            color: colors.ink,
            opacity: mark ? revealed.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1,
          },
        ]}
      >
        {letter ?? ''}
      </Animated.Text>
      {mark ? (
        <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: revealed }]} pointerEvents="none">
          <Text style={[styles.letter, { fontSize: size * 0.56, lineHeight: size * 1.05, color: colors.onMark }]}>{letter}</Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tile: { borderWidth: 2, borderRadius: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: fonts.arabicBold, textAlign: 'center', includeFontPadding: false },
});
