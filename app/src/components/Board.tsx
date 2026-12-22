import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Tile } from './Tile';
import { LEN, ROWS, score } from '../lib/game';

export type BoardHandle = { shake: () => void };

type Props = {
  guesses: string[];
  current: string[];
  target: string[];
  tile: number;
  revealRow: number | null; // row whose colours are being revealed right now
  winRow: number | null;
};

/** Matches the website: each tile starts 180ms after the previous, right to left. */
export const FLIP_STAGGER = 180;
export const BOUNCE_STAGGER = 100;

export const Board = forwardRef<BoardHandle, Props>(function Board({ guesses, current, target, tile, revealRow, winRow }, ref) {
  const shakeX = useRef(new Animated.Value(0)).current;
  useImperativeHandle(ref, () => ({
    shake: () => {
      shakeX.stopAnimation();
      shakeX.setValue(0);
      // Website shake: 0.45s, ±6px.
      Animated.sequence(
        [-6, 6, -6, 6, 0].map((v) =>
          Animated.timing(shakeX, { toValue: v, duration: 90, useNativeDriver: true }),
        ),
      ).start();
    },
  }));

  const gap = Math.round(tile * 0.09);
  return (
    <View style={{ gap }} accessibilityRole="grid" accessibilityLabel="Guesses">
      {Array.from({ length: ROWS }, (_, r) => {
        const word = r < guesses.length ? [...guesses[r]] : r === guesses.length ? current : [];
        const marks = r < guesses.length ? score(word, target) : null;
        // Arabic reads right to left: the first letter sits on the right.
        // Keep a stable wrapper so submitting a guess does not remount the row mid-flip.
        return (
          <Animated.View
            key={r}
            style={r === guesses.length ? { transform: [{ translateX: shakeX }] } : undefined}
          >
            <View style={[styles.row, { gap }]}>
              {Array.from({ length: LEN }, (_, c) => (
                <Tile
                  key={c}
                  size={tile}
                  letter={word[c]}
                  mark={marks?.[c]}
                  revealDelay={revealRow === r ? c * FLIP_STAGGER : undefined}
                  bounceDelay={winRow === r ? c * BOUNCE_STAGGER : undefined}
                />
              ))}
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row-reverse', justifyContent: 'center' },
});
