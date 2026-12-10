import { useEffect, useState } from 'react';
import { Linking, Platform, Share, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Sheet, H3, Button, Card, P } from '../components/ui';
import { StatsView } from '../components/StatsView';
import { Countdown } from '../components/Countdown';
import { PlayButton } from '../components/PlayButton';
import { ShareIcon } from '../components/Icons';
import { answerOf, useApp } from '../lib/store';
import { arabicDigits, currentStreak, shareText, TRANSLIT } from '../lib/game';
import { getVerse } from '../lib/quran';
import { requestReminderPermission, permissionDenied } from '../lib/reminders';
import { haptic } from '../lib/haptics';
import { fonts } from '../lib/theme';

export default function Result() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getRound, colors, today, data, settings, setSettings, update, dark } = useApp();
  const round = id ? getRound(id) : undefined;
  const [audioError, setAudioError] = useState(false);
  const [denied, setDenied] = useState(false);
  useEffect(() => { permissionDenied().then(setDenied); }, []);

  if (!round || !round.done) {
    return (
      <Sheet>
        <P>This puzzle isn't finished yet.</P>
        <Button title="Back to the puzzle" onPress={() => router.back()} />
      </Sheet>
    );
  }

  const answer = answerOf(round);
  const root = [...answer.r];
  const verse = getVerse(answer.k);
  const word = verse?.words.find((w) => w.position === answer.w);
  const isToday = round.mode === 'daily' && round.n === today;
  const nextArchive = round.mode === 'archive' && round.n && round.n + 1 < today ? round.n + 1 : null;
  const label = round.mode === 'practice' ? 'practice' : `#${round.n}`;
  const showReminderAsk = Platform.OS !== 'web' && round.mode === 'daily' && !settings.reminder && !data.reminderPrompted && !denied;

  const share = async () => {
    haptic.tap();
    const message = shareText({
      label, guesses: round.guesses, target: root, won: round.won, hard: round.hard, hint: round.hint,
      streak: round.mode === 'daily' ? currentStreak(data.stats, today) : 0, dark, contrast: settings.contrast,
    });
    try {
      await Share.share({ message });
    } catch {}
  };

  const enableReminder = async () => {
    update({ reminderPrompted: true });
    if (await requestReminderPermission()) {
      setSettings({ reminder: true });
      haptic.win();
    } else {
      setDenied(true);
    }
  };

  const go = (href: string) => {
    router.dismissTo(href as never);
  };

  return (
    <Sheet testID="result-sheet">
      <View style={styles.head}>
        <Text style={[styles.verdict, { color: colors.ink }]}>{round.won ? 'Masha Allah!' : 'Today’s root was'}</Text>
        <View style={styles.rootRow} accessible accessibilityLabel={`The root was ${root.join(' ')}`}>
          {root.map((c, i) => (
            <View key={i} style={[styles.rootTile, { backgroundColor: round.won ? colors.g : colors.x }]}>
              <Text style={styles.rootLetter}>{c}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.meta, { color: colors.inkSoft }]}>
          {root.map((c) => TRANSLIT[c]).join('-')} · {answer.n.toLocaleString()} words in the Quran come from this root
        </Text>
      </View>

      {round.mode === 'daily' ? <StatsView highlight={round.won ? round.guesses.length : undefined} /> : null}

      <View style={styles.shareRow}>
        {isToday ? (
          <View style={{ flex: 1 }}>
            <Text style={[styles.nextLabel, { color: colors.inkSoft }]}>Next Qurdle</Text>
            <Countdown style={{ ...styles.countdown, color: colors.ink }} />
          </View>
        ) : null}
        <Button testID="share-btn" title="Share" kind="green" onPress={share} icon={<ShareIcon color="#fff" />} style={{ flex: isToday ? 1 : undefined, alignSelf: isToday ? undefined : 'stretch' }} />
      </View>

      {showReminderAsk ? (
        <Card>
          <Text style={[styles.cardTitle, { color: colors.ink }]}>Never miss a day</Text>
          <P soft>Get a gentle reminder at 9:00 AM when a new root is ready. You can change the time in Settings.</P>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button testID="reminder-yes" title="Remind me" onPress={enableReminder} style={{ flex: 1, paddingVertical: 11 }} />
            <Button title="Not now" kind="secondary" onPress={() => update({ reminderPrompted: true })} style={{ flex: 1, paddingVertical: 11 }} />
          </View>
        </Card>
      ) : null}

      <Card>
        <H3>A word from this root</H3>
        <View style={styles.wordLine}>
          <PlayButton testID="word-play" url={word?.audio ?? null} label="Hear the word" onError={() => setAudioError(true)} />
          <Text style={[styles.word, { color: colors.ink }]}>{answer.ar}</Text>
          <Text style={[styles.gloss, { color: colors.inkSoft }]} numberOfLines={2}>“{answer.en}”</Text>
        </View>
      </Card>

      {verse ? (
        <Card>
          <H3>Where it appears · {verse.chapterName} {answer.k}</H3>
          <Text style={[styles.ayah, { color: colors.ink }]}>
            {verse.words.map((w, i) => (
              <Text key={w.position}>
                {i ? ' ' : ''}
                <Text style={w.position === answer.w ? { backgroundColor: colors.mark } : undefined}>{w.text}</Text>
              </Text>
            ))}
            {' '}﴿{arabicDigits(verse.ayah)}﴾
          </Text>
          <P soft style={{ fontSize: 15 }}>{verse.translation}</P>
          <View style={styles.ayahFoot}>
            <PlayButton testID="ayah-play" url={verse.audio} label="Play recitation" onError={() => setAudioError(true)} />
            <Text style={[styles.credit, { color: colors.inkSoft }]}>Recited by Mishary Alafasy · Saheeh International</Text>
          </View>
          {audioError ? (
            <Text style={[styles.credit, { color: colors.inkSoft }]}>Couldn't load the audio. Recitations need a connection the first time, then play offline.</Text>
          ) : null}
          <Text
            accessibilityRole="link"
            onPress={() => Linking.openURL(`https://quran.com/${answer.k}`)}
            style={[styles.link, { color: colors.ink }]}
          >
            Read the full surah on Quran.com
          </Text>
        </Card>
      ) : null}

      {nextArchive ? <Button title={`Play Qurdle #${nextArchive}`} kind="secondary" onPress={() => go(`/?n=${nextArchive}`)} /> : null}
      <Button
        testID="practice-btn"
        title={round.mode === 'practice' ? 'Another practice root' : 'Play a practice root'}
        kind="secondary"
        onPress={() => go(`/?practice=${Date.now()}`)}
      />
      {round.mode !== 'daily' || !isToday ? <Button title="Today's Qurdle" kind="secondary" onPress={() => go('/')} /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: 10, marginBottom: 6 },
  verdict: { fontFamily: fonts.display, fontSize: 26 },
  rootRow: { flexDirection: 'row-reverse', gap: 8 },
  rootTile: { width: 58, height: 58, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rootLetter: { fontFamily: fonts.arabicBold, fontSize: 32, color: '#fff', lineHeight: 60 },
  meta: { fontFamily: fonts.body, fontSize: 13, textAlign: 'center' },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 6 },
  nextLabel: { fontFamily: fonts.semibold, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },
  countdown: { fontFamily: fonts.bold, fontSize: 26 },
  cardTitle: { fontFamily: fonts.bold, fontSize: 17 },
  wordLine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  word: { fontFamily: fonts.arabicBold, fontSize: 30, lineHeight: 52 },
  gloss: { fontFamily: fonts.body, fontSize: 15, flex: 1 },
  ayah: { fontFamily: fonts.arabic, fontSize: 25, lineHeight: 50, writingDirection: 'rtl', textAlign: 'right' },
  ayahFoot: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  credit: { fontFamily: fonts.body, fontSize: 12, flex: 1 },
  link: { fontFamily: fonts.semibold, fontSize: 14, textDecorationLine: 'underline' },
});
