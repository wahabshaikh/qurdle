import { Share, Text, View } from 'react-native';
import { Sheet, H2, Button } from '../components/ui';
import { StatsView } from '../components/StatsView';
import { Countdown } from '../components/Countdown';
import { ShareIcon } from '../components/Icons';
import { answerOf, useApp } from '../lib/store';
import { currentStreak, shareText } from '../lib/game';
import { fonts } from '../lib/theme';

export default function Stats() {
  const { data, today, colors, settings, dark } = useApp();
  const game = data.day === today && data.game?.done ? data.game : null;
  const share = () => {
    if (!game) return;
    Share.share({
      message: shareText({
        label: `#${game.n}`, guesses: game.guesses, target: [...answerOf(game).r], won: game.won, hard: game.hard, hint: game.hint,
        streak: currentStreak(data.stats, today), dark, contrast: settings.contrast,
      }),
    }).catch(() => {});
  };
  return (
    <Sheet testID="stats-sheet">
      <H2>Statistics</H2>
      <StatsView highlight={game?.won ? game.guesses.length : undefined} />
      {game ? (
        <View style={{ gap: 12, marginTop: 10 }}>
          <Button title="Share today's result" kind="green" onPress={share} icon={<ShareIcon color="#fff" />} />
          <Text style={{ fontFamily: fonts.body, color: colors.inkSoft, textAlign: 'center' }}>
            Next Qurdle in <Countdown style={{ fontFamily: fonts.bold, color: colors.ink }} />
          </Text>
        </View>
      ) : null}
    </Sheet>
  );
}
