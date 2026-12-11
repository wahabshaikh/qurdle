// Colours match the website (site/qurdle.css) so the app and site feel like one product.
export type Palette = {
  g: string; y: string; x: string; bg: string; ink: string; inkSoft: string; surface: string; card: string;
  tileLine: string; tileFilled: string; key: string; keyX: string; keyT: string; mark: string; gold: string; onMark: string;
  line: string; shadow: string; chip: string;
};

const light: Palette = {
  g: '#3a9b6f', y: '#d6a52b', x: '#8a8578', bg: '#f6f3ec', ink: '#1d1a16', inkSoft: '#5b544b', surface: '#ffffff',
  card: '#f8f5ee', tileLine: '#d8d1c2', tileFilled: '#a69e8c', key: '#e4ded0', keyX: '#b9b3a6', keyT: '#7a7264',
  mark: '#fde9a8', gold: '#e0a526', onMark: '#ffffff',
  line: 'rgba(29,26,22,0.08)', shadow: '#5b4a2a', chip: '#efe9dc',
};
const dark: Palette = {
  g: '#3d8f69', y: '#b99128', x: '#3d3a34', bg: '#17150f', ink: '#f1ece0', inkSoft: '#a9a195', surface: '#221f19',
  card: '#2b2720', tileLine: '#3d3a34', tileFilled: '#6b655a', key: '#57524a', keyX: '#2e2b26', keyT: '#c9c1b2',
  mark: '#6b5718', gold: '#e0a526', onMark: '#ffffff',
  line: 'rgba(241,236,224,0.09)', shadow: '#000000', chip: '#2f2b23',
};

export function palette(isDark: boolean, contrast: boolean): Palette {
  const p = isDark ? dark : light;
  return contrast ? { ...p, g: '#f5793a', y: '#85c0f9' } : p;
}

export const fonts = {
  display: 'Fraunces_800ExtraBold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  arabic: 'Amiri_400Regular',
  arabicBold: 'Amiri_700Bold',
};

export const radius = { tile: 10, key: 9, card: 20, pill: 999 };

/** Soft, warm elevation used for floating things (toast, pills, segmented control). */
export const elevation = (color: string, level: 1 | 2 = 1) => ({
  shadowColor: color,
  shadowOpacity: level === 1 ? 0.1 : 0.18,
  shadowRadius: level === 1 ? 6 : 16,
  shadowOffset: { width: 0, height: level === 1 ? 2 : 6 },
  elevation: level === 1 ? 2 : 6,
});
