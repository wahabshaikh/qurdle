import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../lib/store';
import { fonts } from '../lib/theme';
import { TRANSLIT, type Mark } from '../lib/game';
import { haptic } from '../lib/haptics';

const LABEL: Record<Mark, string> = { g: 'correct', y: 'in the root, wrong spot', x: 'not in the root' };

/** Matches the website flip: 500ms ease, colour swap at the midpoint. */
export const FLIP_MS = 500;
const FLIP_EASE = Easing.bezier(0.25, 0.1, 0.25, 1);
const BOUNCE_EASE = Easing.bezier(0.25, 0.1, 0.25, 1);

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
  const instant = !!mark && revealDelay === undefined;
  const flip = useRef(new Animated.Value(instant ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const bounce = useRef(new Animated.Value(0)).current;
  const shown = useRef(instant);

  // Pop when a letter is typed. Matches the website's 100ms scale(1.08).
  const prevLetter = useRef(letter);
  useEffect(() => {
    if (letter && !prevLetter.current && !mark) {
      pop.setValue(1);
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.08, duration: 50, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pop, { toValue: 1, duration: 50, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start();
    }
    prevLetter.current = letter;
  }, [letter, mark, pop]);

  // Flip to reveal the colour. rotateX matches the website. Overflow stays
  // visible on the rotating layer so iOS does not clip the tile into a sliver.
  useEffect(() => {
    if (!mark) {
      shown.current = false;
      flip.setValue(0);
      return;
    }
    if (revealDelay === undefined) {
      shown.current = true;
      flip.setValue(1);
      return;
    }
    if (shown.current) return;

    let cancelled = false;
    flip.setValue(0);
    const hapticTimer = setTimeout(() => haptic.tile(), revealDelay + FLIP_MS / 2);
    Animated.timing(flip, {
      toValue: 1,
      duration: FLIP_MS,
      delay: revealDelay,
      easing: FLIP_EASE,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished || cancelled) return;
      shown.current = true;
      flip.setValue(1);
    });

    return () => {
      cancelled = true;
      clearTimeout(hapticTimer);
      flip.stopAnimation();
    };
  }, [mark, revealDelay, flip]);

  useEffect(() => {
    if (bounceDelay === undefined) return;
    bounce.setValue(0);
    // Website bounce: 0.6s ease, −24px peak, slight overshoot below rest.
    const anim = Animated.sequence([
      Animated.delay(bounceDelay),
      Animated.timing(bounce, { toValue: 0, duration: 120, easing: BOUNCE_EASE, useNativeDriver: true }),
      Animated.timing(bounce, { toValue: -24, duration: 120, easing: BOUNCE_EASE, useNativeDriver: true }),
      Animated.timing(bounce, { toValue: 4, duration: 120, easing: BOUNCE_EASE, useNativeDriver: true }),
      Animated.timing(bounce, { toValue: -6, duration: 120, easing: BOUNCE_EASE, useNativeDriver: true }),
      Animated.timing(bounce, { toValue: 0, duration: 120, easing: BOUNCE_EASE, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [bounceDelay, bounce]);

  const rotateX = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '90deg', '0deg'] });
  // Colour switches at the halfway point of the flip.
  const revealed = flip.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: [0, 0, 1, 1] });

  const markColor = mark ? colors[mark] : 'transparent';
  const label = letter ? `${letter} (${TRANSLIT[letter] ?? ''})${mark ? `, ${LABEL[mark]}` : ''}` : 'empty';
  const letterStyle = { fontSize: size * 0.56, lineHeight: size * 0.72 };

  return (
    <Animated.View
      accessible
      accessibilityLabel={label}
      collapsable={false}
      style={{ width: size, height: size, overflow: 'visible', transform: [{ translateY: bounce }, { scale: pop }] }}
    >
      <Animated.View
        collapsable={false}
        style={{
          width: size,
          height: size,
          overflow: 'visible',
          transformOrigin: 'center',
          transform: [{ perspective: 900 }, { rotateX }],
        }}
      >
        <View
          style={[
            styles.tile,
            {
              width: size,
              height: size,
              borderColor: letter ? colors.tileFilled : colors.tileLine,
              backgroundColor: colors.bg,
            },
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: markColor, opacity: revealed }]}
          />
          <Animated.Text
            style={[
              styles.letter,
              letterStyle,
              { color: colors.ink, opacity: mark ? revealed.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1 },
            ]}
          >
            {letter ?? ''}
          </Animated.Text>
          {mark ? (
            <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: revealed }]} pointerEvents="none">
              <Text style={[styles.letter, letterStyle, { color: colors.onMark }]}>{letter}</Text>
            </Animated.View>
          ) : null}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tile: { borderWidth: 2, borderRadius: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: fonts.arabicBold, textAlign: 'center', includeFontPadding: false },
});
