// Small shared building blocks for the sheets.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../lib/store';
import { fonts } from '../lib/theme';

export function Sheet({ children, testID }: { children: ReactNode; testID?: string }) {
  const { colors } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      testID={testID}
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + 28 }]}
    >
      {children}
    </ScrollView>
  );
}

export function H2({ children }: { children: ReactNode }) {
  const { colors } = useApp();
  return <Text accessibilityRole="header" style={[styles.h2, { color: colors.ink }]}>{children}</Text>;
}

export function H3({ children }: { children: ReactNode }) {
  const { colors } = useApp();
  return <Text accessibilityRole="header" style={[styles.h3, { color: colors.inkSoft }]}>{children}</Text>;
}

export function P({ children, soft, style }: { children: ReactNode; soft?: boolean; style?: object }) {
  const { colors } = useApp();
  return <Text style={[styles.p, { color: soft ? colors.inkSoft : colors.ink }, style]}>{children}</Text>;
}

export function B({ children }: { children: ReactNode }) {
  return <Text style={{ fontFamily: fonts.bold }}>{children}</Text>;
}

type BtnProps = { title: string; onPress: () => void; kind?: 'primary' | 'green' | 'secondary'; icon?: ReactNode; testID?: string; style?: StyleProp<ViewStyle> };
export function Button({ title, onPress, kind = 'primary', icon, testID, style }: BtnProps) {
  const { colors } = useApp();
  const bg = kind === 'green' ? colors.g : kind === 'primary' ? colors.ink : 'transparent';
  const fg = kind === 'secondary' ? colors.ink : kind === 'primary' ? colors.bg : '#fff';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor: kind === 'secondary' ? colors.tileLine : bg, opacity: pressed ? 0.75 : 1 },
        style,
      ]}
    >
      <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
      {icon}
    </Pressable>
  );
}

export function SettingRow({ title, sub, value, onChange, testID }: { title: string; sub?: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  const { colors } = useApp();
  return (
    <View style={[styles.setting, { borderBottomColor: colors.tileLine }]}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={[styles.settingTitle, { color: colors.ink }]}>{title}</Text>
        {sub ? <Text style={[styles.settingSub, { color: colors.inkSoft }]}>{sub}</Text> : null}
      </View>
      <Switch
        testID={testID}
        accessibilityLabel={title}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.g, false: colors.tileLine }}
      />
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const { colors } = useApp();
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.tileLine }]}>{children}</View>;
}

const styles = StyleSheet.create({
  sheet: { padding: 22, paddingTop: 26, gap: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
  h2: { fontFamily: fonts.display, fontSize: 26, letterSpacing: -0.4, marginBottom: 4 },
  h3: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', marginTop: 6 },
  p: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 999, paddingVertical: 14, paddingHorizontal: 22, borderWidth: 1.5 },
  btnText: { fontFamily: fonts.bold, fontSize: 16 },
  setting: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  settingTitle: { fontFamily: fonts.semibold, fontSize: 16 },
  settingSub: { fontFamily: fonts.body, fontSize: 13, marginTop: 2 },
  card: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 10 },
});
