import { useEffect, useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Text } from 'react-native';
import * as Application from 'expo-application';
import * as StoreReview from 'expo-store-review';
import { Sheet, H2, H3, SettingRow, Group, LinkRow, Segmented } from '../components/ui';
import { useApp } from '../lib/store';
import { permissionDenied, requestReminderPermission } from '../lib/reminders';
import { haptic } from '../lib/haptics';
import { fonts } from '../lib/theme';

const TIMES: [number, number, string][] = [[7, 0, '7 AM'], [9, 0, '9 AM'], [12, 30, '12:30'], [18, 0, '6 PM'], [21, 0, '9 PM']];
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

  const rate = async () => {
    const url = StoreReview.storeUrl();
    if (url) Linking.openURL(Platform.OS === 'ios' ? `${url}?action=write-review` : url);
    else if (await StoreReview.hasAction()) StoreReview.requestReview();
  };

  return (
    <Sheet testID="settings-sheet">
      <H2>Settings</H2>
      <H3>Game</H3>
      <Group>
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
        <SettingRow testID="set-translit" title="Show letter sounds" sub="English sound on each key" value={settings.translit} onChange={(v) => setSettings({ translit: v })} last={Platform.OS === 'web'} />
        {Platform.OS !== 'web' ? (
          <SettingRow title="Haptics" sub="Feel each key, flip and win" value={settings.haptics} onChange={(v) => setSettings({ haptics: v })} last />
        ) : null}
      </Group>

      <H3>Appearance</H3>
      <Segmented options={THEMES} value={settings.theme} onChange={(v) => setSettings({ theme: v })} testIDPrefix="theme" />
      <Group>
        <SettingRow testID="set-contrast" title="High contrast colours" sub="Orange and blue instead of green and yellow" value={settings.contrast} onChange={(v) => setSettings({ contrast: v })} last />
      </Group>

      {Platform.OS !== 'web' ? (
        <>
          <H3>Reminder</H3>
          <Group>
            <SettingRow
              testID="set-reminder"
              title="Daily reminder"
              sub={denied && !settings.reminder ? 'Notifications are turned off for Qurdle in iOS Settings' : 'A nudge when a new root is ready, skipped once you’ve played'}
              value={settings.reminder}
              onChange={toggleReminder}
              last
            />
          </Group>
          {settings.reminder ? (
            <Segmented
              options={TIMES.map(([h, m, l]) => [`${h}:${m}`, l] as [string, string])}
              value={`${settings.reminderHour}:${settings.reminderMinute}`}
              onChange={(v) => {
                const [h, m] = v.split(':').map(Number);
                setSettings({ reminderHour: h, reminderMinute: m });
              }}
            />
          ) : null}
        </>
      ) : null}

      <H3>About</H3>
      <Group>
        {Platform.OS !== 'web' ? <LinkRow title="Rate Qurdle" onPress={rate} /> : null}
        <LinkRow title="How Qurdle works" onPress={() => Linking.openURL('https://qurdle.wahabshaikh.com/#about')} />
        <LinkRow title="Send feedback" onPress={() => Linking.openURL('https://github.com/wahabshaikh/qurdle/issues')} />
        <LinkRow title="Privacy policy" onPress={() => Linking.openURL('https://qurdle.wahabshaikh.com/privacy')} />
        <LinkRow title="Open source on GitHub" onPress={() => Linking.openURL('https://github.com/wahabshaikh/qurdle')} last />
      </Group>
      <Text style={[styles.fine, { color: colors.inkSoft }]}>
        Qurdle #{today} · Version {Application.nativeApplicationVersion ?? '1.0.0'}
        {Application.nativeBuildVersion ? ` (${Application.nativeBuildVersion})` : ''}
        {'\n'}Roots from the Quranic Arabic Corpus. Text, translation and recitation from Quran.com.
      </Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fine: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 16 },
});
