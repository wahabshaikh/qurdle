import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

let enabled = true;
export const setHapticsEnabled = (on: boolean) => { enabled = on; };
const ok = () => enabled && Platform.OS !== 'web';

export const haptic = {
  key: () => ok() && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  tile: () => ok() && Haptics.selectionAsync().catch(() => {}),
  error: () => ok() && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}),
  win: () => ok() && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  lose: () => ok() && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
  tap: () => ok() && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {}),
};
