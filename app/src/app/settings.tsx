import { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Application from 'expo-application';
import * as StoreReview from 'expo-store-review';
import { Sheet, H2, H3, SettingRow } from '../components/ui';
import { useApp } from '../lib/store';
import { permissionDenied, requestReminderPermission } from '../lib/reminders';
import { haptic } from '../lib/haptics';
import { fonts } from '../lib/theme';

const TIMES: [number, number, string][] = [[7, 0, '7 AM'], [9, 0, '9 AM'], [12, 30, '12:30 PM'], [18, 0, '6 PM'], [21, 0, '9 PM']];
const THEMES: [null | 'light' | 'dark', string][] = [[null, 'System'], ['light', 'Light'], ['dark', 'Dark']];

export default function Settings() {
  const { settings, setSettings, colors, data, today } = useApp();
  const [denied, setDenied] = useState(false);
  useEffect(() => { permissionDenied().then(setDenied); }, []);
  const inProgress = data.day === today && !!data.game && data.game.guesses.length > 0 && !data.game.done;

  const toggleReminder = async (on: boolean) => {
    if (!on) return setSettings({ reminder: false });
    if (await requestReminderPermission()) {
      setSettings({ reminder: true });
      haptic.win();
    } else {
      setDenied(true);
      Alert.alert('Notifications are off', 'Allow notifications for Qurdle in Settings to get a daily reminder.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
    }
  };

  const chip = (selected: boolean, label: string, onPress: () => void, testID?: string) => (
    <Pressable
      key={label}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => { haptic.tap(); onPress(); }}
      style={[styles.chip, { borderColor: selected ? colors.ink : colors.tileLine, backgroundColor: selected ? colors.ink : 'transparent' }]}
    >
      <Text style={[styles.chipText, { color: selected ? colors.bg : colors.ink }]}>{label}</Text>
    </Pressable>
  );

  const rate = async () => {
    const url = StoreReview.storeUrl();
    if (url) Linking.openURL(Platform.OS === 'ios' ? `${url}?action=write-review` : url);
    else if (await StoreReview.hasAction()) StoreReview.requestReview();
  };

  return (
    <Sheet testID="settings-sheet">
      <H2>Settings</H2>
      <SettingRow
        testID="set-hard"
        title="Hard mode"
        sub="Any revealed letters must be used in later guesses"
        value={settings.hard}
        onChange={(v) => {
          if (inProgress) {
            Alert.alert('Finish today’s puzzle first', 'Hard mode can only be changed at the start of a round.');
            return;
          }
          setSettings({ hard: v });
        }}
      />
      <SettingRow testID="set-contrast" title="High contrast mode" sub="For improved colour vision" value={settings.contrast} onChange={(v) => setSettings({ contrast: v })} />
      <SettingRow testID="set-translit" title="Show letter sounds" sub="English sound on each key" value={settings.translit} onChange={(v) => setSettings({ translit: v })} />
      {Platform.OS !== 'web' ? (
        <SettingRow title="Haptics" sub="Feel each key, flip and win" value={settings.haptics} onChange={(v) => setSettings({ haptics: v })} />
      ) : null}

      <H3>Appearance</H3>
      <View style={styles.chips}>{THEMES.map(([v, l]) => chip(settings.theme === v, l, () => setSettings({ theme: v }), `theme-${l.toLowerCase()}`))}</View>

      {Platform.OS !== 'web' ? (
        <>
          <SettingRow
            testID="set-reminder"
            title="Daily reminder"
            sub={denied && !settings.reminder ? 'Notifications are turned off for Qurdle in iOS Settings' : 'A nudge when a new root is ready, skipped once you’ve played'}
            value={settings.reminder}
            onChange={toggleReminder}
          />
          {settings.reminder ? (
            <View style={styles.chips}>
              {TIMES.map(([h, m, l]) =>
                chip(settings.reminderHour === h && settings.reminderMinute === m, l, () => setSettings({ reminderHour: h, reminderMinute: m })),
              )}
            </View>
          ) : null}
        </>
      ) : null}

      <H3>About</H3>
      <View style={{ gap: 12 }}>
        {Platform.OS !== 'web' ? <Link text="Rate Qurdle" onPress={rate} /> : null}
        <Link text="How Qurdle works and FAQ" onPress={() => Linking.openURL('https://qurdle.wahabshaikh.com/#about')} />
        <Link text="Send feedback or report a problem" onPress={() => Linking.openURL('https://github.com/wahabshaikh/qurdle/issues')} />
        <Link text="Privacy policy" onPress={() => Linking.openURL('https://qurdle.wahabshaikh.com/privacy')} />
        <Link text="Open source on GitHub" onPress={() => Linking.openURL('https://github.com/wahabshaikh/qurdle')} />
      </View>
      <Text style={[styles.fine, { color: colors.inkSoft }]}>
        Qurdle #{today} · Version {Application.nativeApplicationVersion ?? '1.0.0'}
        {Application.nativeBuildVersion ? ` (${Application.nativeBuildVersion})` : ''}
        {'\n'}Roots from the Quranic Arabic Corpus. Text, translation and recitation from Quran.com.
      </Text>
    </Sheet>
  );
}

function Link({ text, onPress }: { text: string; onPress: () => void }) {
  const { colors } = useApp();
  return (
    <Text accessibilityRole="link" onPress={onPress} style={{ fontFamily: fonts.semibold, fontSize: 15, color: colors.ink, textDecorationLine: 'underline' }}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 14 },
  chipText: { fontFamily: fonts.semibold, fontSize: 14 },
  fine: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 16 },
});
