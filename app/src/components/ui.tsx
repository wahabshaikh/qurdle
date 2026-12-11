// Small shared building blocks for the sheets.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../lib/store';
import { fonts, radius } from '../lib/theme';
import { PressableScale } from './Motion';
import { ChevronIcon } from './Icons';
import { haptic } from '../lib/haptics';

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
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      onPress={() => { haptic.tap(); onPress(); }}
      pressedScale={0.96}
      style={[styles.btn, { backgroundColor: bg, borderColor: kind === 'secondary' ? colors.tileLine : bg }, style]}
    >
      <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
      {icon}
    </PressableScale>
  );
}

/** A rounded group of rows, like iOS Settings. */
export function Group({ children }: { children: ReactNode }) {
  const { colors } = useApp();
  return <View style={[styles.group, { backgroundColor: colors.card }]}>{children}</View>;
}

export function SettingRow({ title, sub, value, onChange, testID, last }: { title: string; sub?: string; value: boolean; onChange: (v: boolean) => void; testID?: string; last?: boolean }) {
  const { colors } = useApp();
  return (
    <View style={[styles.setting, { borderBottomColor: colors.line, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth }]}>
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

export function LinkRow({ title, onPress, last }: { title: string; onPress: () => void; last?: boolean }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed }) => [styles.link, { borderBottomColor: colors.line, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, opacity: pressed ? 0.55 : 1 }]}
    >
      <Text style={[styles.settingTitle, { color: colors.ink, flex: 1 }]}>{title}</Text>
      <ChevronIcon color={colors.inkSoft} size={16} />
    </Pressable>
  );
}

/** Segmented picker (System / Light / Dark, reminder times). */
export function Segmented<T>({ options, value, onChange, testIDPrefix }: { options: [T, string][]; value: T; onChange: (v: T) => void; testIDPrefix?: string }) {
  const { colors, dark } = useApp();
  return (
    <View style={[styles.seg, { backgroundColor: colors.chip }]}>
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <Pressable
            key={label}
            testID={testIDPrefix ? `${testIDPrefix}-${label.toLowerCase()}` : undefined}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => { haptic.tap(); onChange(v); }}
            style={[styles.segItem, on && { backgroundColor: dark ? colors.key : colors.surface, shadowColor: colors.shadow, shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 }]}
          >
            <Text style={[styles.segText, { color: on ? colors.ink : colors.inkSoft }]} numberOfLines={1}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const { colors } = useApp();
  return <View style={[styles.card, { backgroundColor: colors.card }]}>{children}</View>;
}

const styles = StyleSheet.create({
  sheet: { padding: 22, paddingTop: 26, gap: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
  h2: { fontFamily: fonts.display, fontSize: 30, letterSpacing: -0.6, marginBottom: 2 },
  h3: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.1, textTransform: 'uppercase', marginTop: 8 },
  p: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, paddingVertical: 15, paddingHorizontal: 22, borderWidth: 1 },
  btnText: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: 0.1 },
  group: { borderRadius: 18, paddingHorizontal: 16 },
  setting: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13 },
  settingTitle: { fontFamily: fonts.semibold, fontSize: 16 },
  settingSub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, marginTop: 2 },
  link: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15 },
  seg: { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9 },
  segText: { fontFamily: fonts.semibold, fontSize: 14 },
  card: { borderRadius: radius.card, padding: 18, gap: 12 },
});
