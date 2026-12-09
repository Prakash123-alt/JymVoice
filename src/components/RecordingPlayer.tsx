import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n/useT';
import { formatClock } from '@/lib/dates';
import { usePlaybackStore } from '@/state/playbackStore';
import { MIN_TOUCH } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText, Icon } from './ui';

type Props = {
  /** Unique within the screen; used so only one player runs at a time. */
  id: string;
  uri: string;
  label: string;
  /** Fallback when the player hasn't loaded the duration yet. */
  durationMs?: number;
};

/**
 * Play/pause row for a local recording. Mount with `key={uri}` if the uri can change.
 */
export function RecordingPlayer({ id, uri, label, durationMs }: Props) {
  const t = useTheme();
  const { t: tr } = useT();
  const player = useAudioPlayer(uri, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const activeId = usePlaybackStore((s) => s.activeId);
  const setActive = usePlaybackStore((s) => s.setActive);

  // Another player started: pause this one.
  useEffect(() => {
    if (activeId !== id && player.playing) player.pause();
  }, [activeId, id, player]);

  // Rewind at the end so the next tap replays from the start.
  useEffect(() => {
    if (status.didJustFinish) {
      void player.seekTo(0);
      if (usePlaybackStore.getState().activeId === id) setActive(null);
    }
  }, [status.didJustFinish, player, id, setActive]);

  const toggle = () => {
    if (status.playing) {
      player.pause();
      setActive(null);
    } else {
      setActive(id);
      player.play();
    }
  };

  const total = status.duration > 0 ? status.duration * 1000 : (durationMs ?? 0);
  const position = status.currentTime * 1000;
  const progress = total > 0 ? Math.min(1, position / total) : 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${status.playing ? tr('pause') : tr('play')} ${label}`}
      accessibilityHint={`Recording length ${formatClock(total)}`}
      disabled={!status.isLoaded}
      onPress={toggle}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: t.colors.surfaceAlt,
          borderRadius: t.radius.pill,
          opacity: !status.isLoaded ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: t.colors.primary, borderRadius: t.radius.pill }]}>
        <Icon name={status.playing ? 'pause' : 'play-arrow'} size={24} color="onPrimary" />
      </View>
      <View style={styles.body}>
        <AppText variant="bodyStrong">{label}</AppText>
        <View style={[styles.track, { backgroundColor: t.colors.border }]}>
          <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: t.colors.primary }]} />
        </View>
      </View>
      <AppText variant="caption" color="textMuted" style={styles.time}>
        {formatClock(status.playing ? position : total)}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingLeft: 8, paddingRight: 20, gap: 12, minHeight: MIN_TOUCH + 16 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 6 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: '100%' },
  time: { minWidth: 36, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
