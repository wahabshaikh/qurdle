// Daily reminder: local notifications only (no server, no push token).
// Instead of one repeating alarm, we schedule the next 14 days individually and skip
// today once today's puzzle is done, so players are never nagged after they've played.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { dateForPuzzle, todayNumber } from './game';

const DAYS = 14;

export async function setupNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: false, shouldShowList: true }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('daily', {
      name: 'Daily puzzle reminder',
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
}

/** Asks for permission if needed. Resolves true when notifications are allowed. */
export async function requestReminderPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted || cur.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return true;
  if (!cur.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return res.granted;
}

export async function permissionDenied(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  return !cur.granted && !cur.canAskAgain;
}

type Opts = { enabled: boolean; hour: number; minute: number; playedToday: boolean; streak: number };

export async function scheduleReminders({ enabled, hour, minute, playedToday, streak }: Opts) {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  if (!enabled) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  const now = Date.now();
  const today = todayNumber();
  for (let n = today; n < today + DAYS; n++) {
    if (n === today && playedToday) continue;
    const at = dateForPuzzle(n);
    at.setHours(hour, minute, 0, 0);
    if (at.getTime() <= now + 60_000) continue;
    // Only the next reminder can honestly mention the streak; later ones depend on future play.
    const keep = (n === today && !playedToday) || (n === today + 1 && playedToday) ? streak : 0;
    const body = keep >= 2
      ? `Keep your ${keep} day streak going. Today's root is waiting.`
      : 'A new three-letter root from the Quran is waiting. Can you solve it in six?';
    await Notifications.scheduleNotificationAsync({
      content: { title: `Qurdle #${n} is ready`, body, data: { url: '/' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'daily' },
    }).catch(() => {});
  }
}
