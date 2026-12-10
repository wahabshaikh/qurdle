import { useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { playAudio, stopAudio } from '../lib/audio';
import { useApp } from '../lib/store';
import { PauseIcon, PlayIcon } from './Icons';

type Props = { url: string | null; label: string; onError?: () => void; testID?: string };

export function PlayButton({ url, label, onError, testID }: Props) {
  const { colors } = useApp();
  const [state, setState] = useState<'idle' | 'playing'>('idle');
  useEffect(() => () => stopAudio(), []);
  if (!url) return null;
  const onPress = () => {
    if (state === 'playing') {
      playAudio(url); // toggles off
      setState('idle');
      return;
    }
    setState('playing');
    playAudio(url, (error) => {
      setState('idle');
      if (error) onError?.();
    });
  };
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={state === 'playing' ? `Pause ${label}` : label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.btn, { backgroundColor: state === 'playing' ? colors.g : colors.ink, opacity: pressed ? 0.8 : 1 }]}
    >
      {state === 'playing' ? <PauseIcon color={colors.bg} /> : <PlayIcon color={colors.bg} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
