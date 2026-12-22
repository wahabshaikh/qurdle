import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../lib/store';
import { fonts } from '../lib/theme';

export type ToastHandle = { show: (msg: string, ms?: number) => void };

export const Toast = forwardRef<ToastHandle, { offset?: number }>(function Toast({ offset = 0 }, ref) {
  const { colors } = useApp();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState('');
  const opacity = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(-10)).current;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useImperativeHandle(ref, () => ({
    show(m, ms = 1600) {
      setMsg(m);
      AccessibilityInfo.announceForAccessibility(m);
      clearTimeout(timer.current);
      opacity.stopAnimation();
      rise.stopAnimation();
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(rise, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
      timer.current = setTimeout(() => {
        Animated.parallel([
          Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
          Animated.timing(rise, { toValue: -10, duration: 200, useNativeDriver: true }),
        ]).start();
      }, ms);
    },
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.wrap, { top: insets.top + 62 + offset, opacity, transform: [{ translateY: rise }] }]}
    >
      <Text testID="toast" style={[styles.text, { backgroundColor: colors.ink, color: colors.bg }]}>{msg}</Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 10 },
  text: { fontFamily: fonts.bold, fontSize: 15, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, overflow: 'hidden' },
});
