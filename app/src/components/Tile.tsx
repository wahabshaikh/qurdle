import { useEffect, useRef, useState } from 'react';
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
  const [flipped, setFlipped] = useState(shown.current);

  // Pop when a letter is typed.
  const prevLetter = useRef(letter);
  useEffect(() => {
    if (letter && !prevLetter.current && !mark) {
      pop.setValue(1.14);
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 28, bounciness: 10 }).start();
    }
    prevLetter.current = letter;
  }, [letter, mark, pop]);

  // Flip to reveal the colour.
  useEffect(() => {
    if (mark && revealDelay !== undefined && !shown.current) {
      flip.setValue(0);
      Animated.sequence([
        Animated.delay(revealDelay),
        Animated.timing(flip, { toValue: 0.5, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      ]).start(() => {
        shown.current = true;
        setFlipped(true);
        haptic.tile();
        Animated.timing(flip, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      });
    }
    if (!mark) {
      shown.current = false;
      setFlipped(false);
      flip.setValue(0);
    }
  }, [mark, revealDelay, flip]);

  useEffect(() => {
    if (bounceDelay === undefined) return;
    Animated.sequence([
      Animated.delay(bounceDelay),
      Animated.timing(bounce, { toValue: -size * 0.32, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(bounce, { toValue: 0, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(bounce, { toValue: -size * 0.1, duration: 100, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(bounce, { toValue: 0, duration: 100, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [bounceDelay, bounce, size]);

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
          borderRadius: Math.round(size * 0.14),
          borderColor: mark && flipped ? markColor : letter ? colors.tileFilled : colors.tileLine,
          backgroundColor: letter && !flipped ? colors.surface : colors.bg,
          transform: [{ perspective: 800 }, { translateY: bounce }, { scale: pop }, { rotateX }],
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
  tile: { borderWidth: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: fonts.arabicBold, textAlign: 'center', includeFontPadding: false },
});
