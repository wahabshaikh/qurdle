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

export const FLIP_STAGGER = 280;

export const Board = forwardRef<BoardHandle, Props>(function Board({ guesses, current, target, tile, revealRow, winRow }, ref) {
  const shakeX = useRef(new Animated.Value(0)).current;
  useImperativeHandle(ref, () => ({
    shake: () => {
      shakeX.setValue(0);
      Animated.sequence(
        [-12, 10, -8, 6, -4, 2, 0].map((v) => Animated.timing(shakeX, { toValue: v, duration: 48, useNativeDriver: true })),
      ).start();
    },
  }));

  const gap = Math.round(tile * 0.1);
  return (
    <View style={{ gap }} accessibilityRole="grid" accessibilityLabel="Guesses">
      {Array.from({ length: ROWS }, (_, r) => {
        const word = r < guesses.length ? [...guesses[r]] : r === guesses.length ? current : [];
        const marks = r < guesses.length ? score(word, target) : null;
        const row = (
          // Arabic reads right to left: the first letter sits on the right.
          <View key={r} style={[styles.row, { gap }]}>
            {Array.from({ length: LEN }, (_, c) => (
              <Tile
                key={c}
                size={tile}
                letter={word[c]}
                mark={marks?.[c]}
                revealDelay={revealRow === r ? c * FLIP_STAGGER : undefined}
                bounceDelay={winRow === r ? c * 120 : undefined}
              />
            ))}
          </View>
        );
        return r === guesses.length ? (
          <Animated.View key={r} style={{ transform: [{ translateX: shakeX }] }}>{row}</Animated.View>
        ) : row;
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row-reverse', justifyContent: 'center' },
});
