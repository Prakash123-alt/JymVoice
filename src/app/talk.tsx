import { File } from 'expo-file-system';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
  type ExpoSpeechRecognitionErrorCode,
} from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet } from 'react-native';

import { analyseBuffer } from '@/audio-metrics';
import {
  analyseSpeech,
  countWords,
  findFillers,
  PACE_RANGE,
  parseWav,
  totalFillers,
  transcriptOnlyAnalysis,
  type SpeechAnalysis,
} from '@/audio-metrics/speech';
import { AnalysisSummary, TipsCard } from '@/components/SpeechResults';
import { AppText, Badge, Button, Card, Eyebrow, Icon, IconCircle, Row, Screen, ScreenHeader } from '@/components/ui';
import { TALK_TOPICS } from '@/content/talkTopics';
import { insertTalkCheck } from '@/db/talkRepository';
import { pick, type Lang } from '@/i18n';
import { useT } from '@/i18n/useT';
import { formatClock } from '@/lib/dates';
import { useTheme } from '@/theme/useTheme';

const TALK_SECONDS = 60;
const FRAME_MS = 40;
const RECOGNITION_LANG: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN' };
/** Errors meaning "no offline model for this language/recogniser". */
const OFFLINE_MISSING: ExpoSpeechRecognitionErrorCode[] = ['language-not-supported', 'service-not-allowed', 'network'];

type Result = { transcript: string; fillers: Map<string, number>; words: number; analysis: SpeechAnalysis };
type Phase =
  | { kind: 'ready' }
  | { kind: 'listening' }
  | { kind: 'analysing' }
  | { kind: 'done'; result: Result }
  | { kind: 'error'; message: string; offlineMissing?: boolean; openSettings?: boolean };

/** Reads the recogniser's saved WAV (if any), analyses it, and deletes it. */
async function analyseAudioFile(uri: string | null, wordCount: number, fillerCount: number): Promise<SpeechAnalysis | null> {
  if (!uri) return null;
  const file = new File(uri);
  try {
    if (!file.exists) return null;
    const { sampleRate, samples } = parseWav(await file.bytes());
    const frames = analyseBuffer(samples, sampleRate, FRAME_MS);
    const frameSeconds = Math.max(256, Math.round((sampleRate * FRAME_MS) / 1000)) / sampleRate;
    return analyseSpeech(frames, frameSeconds, { wordCount, fillerCount });
  } catch {
    return null;
  } finally {
    // The audio was only needed for measuring; never keep it.
    try {
      if (file.exists) file.delete();
    } catch {
      // cache is cleared by the OS eventually
    }
  }
}

/** One-minute free-talk check: speech-to-text for words and fillers, audio analysis for pauses and voice. */
export default function TalkScreen() {
  const db = useSQLiteContext();
  const { t, lang } = useT();
  const theme = useTheme();
  const [topicIndex, setTopicIndex] = useState(() => Math.floor(Math.random() * TALK_TOPICS.length));
  const topic = TALK_TOPICS[topicIndex % TALK_TOPICS.length] ?? { id: 'free', text: { en: '', hi: '', te: '' } };
  const [phase, setPhase] = useState<Phase>({ kind: 'ready' });
  const [online, setOnline] = useState(false);
  const [live, setLive] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(TALK_SECONDS);

  const finals = useRef<string[]>([]);
  const interim = useRef('');
  const audio = useRef<{ uri: string | null; start: number | null; end: number | null }>({ uri: null, start: null, end: null });
  const failed = useRef(false);
  const listening = useRef(false);
  const secondsLeftRef = useRef(TALK_SECONDS);
  useEffect(() => {
    secondsLeftRef.current = secondsLeft;
  }, [secondsLeft]);

  const finish = useCallback(async () => {
    const transcript = (finals.current.length ? finals.current.join(' ') : interim.current).trim();
    const words = countWords(transcript);
    if (words === 0) {
      setPhase({ kind: 'error', message: t('talkNoSpeech') });
      return;
    }
    setPhase({ kind: 'analysing' });
    const fillers = findFillers(transcript, lang);
    const fillerCount = totalFillers(fillers);
    const { uri, start, end } = audio.current;
    const seconds = start && end ? (end - start) / 1000 : TALK_SECONDS - secondsLeftRef.current;
    const analysis =
      (await analyseAudioFile(uri, words, fillerCount)) ?? transcriptOnlyAnalysis(words, seconds, fillerCount);
    await insertTalkCheck(db, {
      lang,
      topic: topic.id,
      transcript,
      fillers: Object.fromEntries(fillers),
      analysis,
    }).catch(() => undefined);
    setPhase({ kind: 'done', result: { transcript, fillers, words, analysis } });
  }, [db, lang, t, topic.id]);

  useSpeechRecognitionEvent('audiostart', (e) => {
    audio.current.start = e.timestamp;
    if (e.uri) audio.current.uri = e.uri;
  });
  useSpeechRecognitionEvent('audioend', (e) => {
    audio.current.end = e.timestamp;
    if (e.uri) audio.current.uri = e.uri;
  });
  useSpeechRecognitionEvent('result', (e) => {
    const text = e.results[0]?.transcript ?? '';
    if (e.isFinal) {
      if (text.trim()) finals.current.push(text.trim());
      interim.current = '';
    } else {
      interim.current = text;
    }
    setLive([...finals.current, interim.current].join(' ').trim());
  });
  useSpeechRecognitionEvent('error', (e) => {
    if (e.error === 'aborted') return;
    // Running out of speech just ends the check; anything already heard still counts.
    if ((e.error === 'no-speech' || e.error === 'speech-timeout') && finals.current.length + interim.current.length > 0) return;
    failed.current = true;
    listening.current = false;
    if (!online && OFFLINE_MISSING.includes(e.error)) {
      setPhase({ kind: 'error', message: t('talkOfflineMissing'), offlineMissing: true });
    } else if (e.error === 'not-allowed') {
      setPhase({ kind: 'error', message: t('rcMicOffBody'), openSettings: true });
    } else if (e.error === 'no-speech' || e.error === 'speech-timeout') {
      setPhase({ kind: 'error', message: t('talkNoSpeech') });
    } else {
      setPhase({ kind: 'error', message: t('talkError', { code: e.error }) });
    }
  });
  useSpeechRecognitionEvent('end', () => {
    const wasListening = listening.current;
    listening.current = false;
    if (failed.current || !wasListening) return;
    void finish();
  });

  // Countdown; stops the recogniser at zero.
  useEffect(() => {
    if (phase.kind !== 'listening') return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          ExpoSpeechRecognitionModule.stop();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase.kind]);

  // Never leave recognition running after leaving the screen.
  useEffect(
    () => () => {
      if (listening.current) {
        listening.current = false;
        ExpoSpeechRecognitionModule.abort();
      }
    },
    [],
  );

  const start = async (useOnline: boolean) => {
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
      setPhase({ kind: 'error', message: t('talkUnavailable') });
      return;
    }
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) {
      setPhase({ kind: 'error', message: t('rcMicOffBody'), openSettings: !perm.canAskAgain });
      return;
    }
    finals.current = [];
    interim.current = '';
    audio.current = { uri: null, start: null, end: null };
    failed.current = false;
    listening.current = true;
    setLive('');
    setSecondsLeft(TALK_SECONDS);
    setPhase({ kind: 'listening' });
    ExpoSpeechRecognitionModule.start({
      lang: RECOGNITION_LANG[lang],
      interimResults: true,
      continuous: true,
      requiresOnDeviceRecognition: !useOnline,
      addsPunctuation: false,
      recordingOptions: { persist: true },
    });
  };

  const useOnlineNow = () => {
    setOnline(true);
    void start(true);
  };

  const [lo, hi] = PACE_RANGE[lang];

  const newTopic = () => {
    setTopicIndex((i) => i + 1);
    setPhase({ kind: 'ready' });
  };

  const footer =
    phase.kind === 'ready' ? (
      <Button label={t('talkStart')} icon="mic" large onPress={() => void start(online)} />
    ) : phase.kind === 'done' ? (
      <Button label={t('talkAgain')} icon="refresh" onPress={newTopic} />
    ) : phase.kind === 'listening' ? (
      <Button label={t('talkStop')} icon="stop" variant="recording" large onPress={() => ExpoSpeechRecognitionModule.stop()} />
    ) : undefined;

  return (
    <Screen scroll header={<ScreenHeader eyebrow={t('practiceFeedback')} title={t('talkTitle')} />} footer={footer}>
      <Card tone="scene" padding="lg">
        <Row gap="sm">
          <IconCircle name="topic" />
          <Eyebrow>{t('talkTopic')}</Eyebrow>
        </Row>
        <AppText variant="heading">{pick(topic.text, lang)}</AppText>
        {phase.kind === 'ready' || phase.kind === 'done' || phase.kind === 'error' ? (
          <Button label={t('talkNewTopic')} icon="shuffle" variant="outline" onPress={newTopic} />
        ) : null}
      </Card>

      {online ? (
        <Badge label={t('talkOnlineOn')} tone="container" icon="cloud-queue" />
      ) : (
        <Badge label={t('onDevice')} tone="container" icon="lock" />
      )}

      {phase.kind === 'ready' ? <AppText color="textMuted">{t('talkHomeBody')}</AppText> : null}

      {phase.kind === 'listening' ? (
        <Card padding="lg" style={styles.centered}>
          <Badge label={t('micLive')} tone="recording" pulse />
          <AppText variant="timer" accessibilityLabel={t('talkTimeLeft', { n: secondsLeft })}>
            {formatClock(secondsLeft * 1000)}
          </AppText>
          <AppText color="textMuted" center>
            {t('talkListening')}
          </AppText>
          {live ? (
            <Card tone="alt" style={styles.stretch}>
              <AppText>{live}</AppText>
            </Card>
          ) : null}
        </Card>
      ) : null}

      {phase.kind === 'analysing' ? (
        <Card padding="lg" style={styles.centered}>
          <ActivityIndicator color={theme.colors.text} size="large" />
          <AppText color="textMuted" accessibilityLiveRegion="polite">
            {t('talkAnalysing')}
          </AppText>
        </Card>
      ) : null}

      {phase.kind === 'error' ? (
        <Card tone="danger" padding="lg">
          <Row gap="sm" style={styles.top}>
            <Icon name="error-outline" />
            <AppText accessibilityRole="alert" style={styles.flex}>
              {phase.message}
            </AppText>
          </Row>
          {phase.offlineMissing ? (
            <Button label={t('talkUseOnline')} icon="cloud-queue" variant="outline" onPress={useOnlineNow} />
          ) : null}
          {phase.openSettings ? (
            <Button label={t('rcOpenSettings')} icon="settings" variant="outline" onPress={() => void Linking.openSettings()} />
          ) : null}
          <Button label={t('tryAgain')} icon="refresh" onPress={() => void start(online)} />
        </Card>
      ) : null}

      {phase.kind === 'done' ? (
        <>
          <Card tone="highlight" padding="lg">
            <AppText variant="heading" accessibilityRole="header">
              {t('talkWords', { n: phase.result.words, s: Math.round(phase.result.analysis.speakingSeconds) })}
            </AppText>
            <AppText variant="caption" color="textMuted">
              {t('talkTarget', { lo, hi })}
            </AppText>
          </Card>
          <Card padding="lg">
            <AnalysisSummary analysis={phase.result.analysis} />
            <AppText>
              {phase.result.fillers.size
                ? t('talkFillersFound', {
                    list: [...phase.result.fillers].map(([w, n]) => `“${w}” ×${n}`).join(', '),
                  })
                : t('talkNoFillers')}
            </AppText>
            <AppText variant="caption" color="textMuted">
              {t('talkFillerNote')}
            </AppText>
          </Card>
          <TipsCard analysis={phase.result.analysis} />
          <Card>
            <Eyebrow>{t('talkTranscript')}</Eyebrow>
            <AppText>{phase.result.transcript}</AppText>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { alignItems: 'flex-start' },
  centered: { alignItems: 'center' },
  stretch: { alignSelf: 'stretch' },
});
