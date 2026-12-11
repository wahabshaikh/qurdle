// Shared motion: a press-to-shrink Pressable and a staggered entrance wrapper.
// Reanimated follows the iOS "Reduce Motion" setting by default.
import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const SPRING = { damping: 18, stiffness: 420, mass: 0.6 };

type ScaleProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; pressedScale?: number; children?: ReactNode };

export function PressableScale({ style, pressedScale = 0.94, onPressIn, onPressOut, children, ...rest }: ScaleProps) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        scale.set(withSpring(pressedScale, SPRING));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, SPRING));
        onPressOut?.(e);
      }}
      style={[style, anim]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Fades and rises into place; pass an index to stagger a list of sections. */
export function Appear({ children, index = 0, style, delay = 0 }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle>; delay?: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay + index * 70).duration(380)} style={style}>
      {children}
    </Animated.View>
  );
}
