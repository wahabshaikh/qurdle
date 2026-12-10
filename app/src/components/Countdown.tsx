import { useEffect, useState } from 'react';
import { Text, type TextStyle } from 'react-native';
import { untilMidnight } from '../lib/game';

export function Countdown({ style }: { style?: TextStyle }) {
  const [t, setT] = useState(untilMidnight);
  useEffect(() => {
    const id = setInterval(() => setT(untilMidnight()), 1000);
    return () => clearInterval(id);
  }, []);
  return <Text style={[{ fontVariant: ['tabular-nums'] }, style]} accessibilityLabel={`Next puzzle in ${t}`}>{t}</Text>;
}
