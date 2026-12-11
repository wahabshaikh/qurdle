import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useApp } from '../lib/store';
import { elevation, fonts } from '../lib/theme';

export type ToastHandle = { show: (msg: string, ms?: number) => void };

/** A pill that drops in under the header and fades away. */
export const Toast = forwardRef<ToastHandle, { top: number }>(function Toast({ top }, ref) {
  const { colors } = useApp();
  const [msg, setMsg] = useState('');
  const shown = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useImperativeHandle(ref, () => ({
    show(m, ms = 1600) {
      setMsg(m);
      AccessibilityInfo.announceForAccessibility(m);
      clearTimeout(timer.current);
      shown.set(0);
      shown.set(withSpring(1, { damping: 15, stiffness: 260, mass: 0.7 }));
      timer.current = setTimeout(() => {
        shown.set(withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }));
      }, ms);
    },
  }));

  const anim = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.get() * 1.4),
    transform: [{ translateY: (1 - shown.get()) * -14 }, { scale: 0.92 + shown.get() * 0.08 }],
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { top }, anim]}>
      <View style={[styles.pill, { backgroundColor: colors.ink }, elevation(colors.shadow, 2)]}>
        <Text testID="toast" style={[styles.text, { color: colors.bg }]}>{msg}</Text>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 10 },
  pill: { borderRadius: 999, paddingHorizontal: 18, paddingVertical: 11, maxWidth: 330 },
  text: { fontFamily: fonts.bold, fontSize: 15, textAlign: 'center' },
});
