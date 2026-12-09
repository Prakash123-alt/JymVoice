import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { forwardRef, useImperativeHandle, useState } from 'react';

import { DRONE_SAMPLE_RATE, encodeWav16, saHz, synthTanpura, type SaNote } from '@/audio-metrics/drone';
import { useT } from '@/i18n/useT';

import { Button } from './ui';

/** Writes (once) and returns the cached drone file for this Sa. */
async function droneFile(note: SaNote): Promise<string> {
  const file = new File(Paths.cache, `tanpura-${note.replace('#', 's')}-v1.wav`);
  if (!file.exists) {
    // Let the button show "loading" before the synthesis blocks the JS thread briefly.
    await new Promise((r) => setTimeout(r, 30));
    const wav = encodeWav16(synthTanpura(saHz(note)), DRONE_SAMPLE_RATE);
    file.create({ overwrite: true });
    await file.write(wav);
  }
  return file.uri;
}

export type DroneHandle = { pause: () => void };

/** Play / stop a looping tanpura drone on the user's Sa. */
export const DronePlayer = forwardRef<DroneHandle, { sa: SaNote }>(function DronePlayer({ sa }, ref) {
  const { t } = useT();
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [loadedFor, setLoadedFor] = useState<SaNote | null>(null);
  const [busy, setBusy] = useState(false);

  useImperativeHandle(ref, () => ({ pause: () => player.pause() }), [player]);

  const toggle = async () => {
    if (status.playing) {
      player.pause();
      return;
    }
    setBusy(true);
    try {
      if (loadedFor !== sa) {
        const uri = await droneFile(sa);
        player.replace({ uri });
        setLoadedFor(sa);
      }
      player.loop = true;
      player.volume = 0.7;
      await setAudioModeAsync({ playsInSilentMode: true });
      player.play();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      label={t('droneTitle', { sa })}
      icon={status.playing ? 'stop' : 'music-note'}
      variant={status.playing ? 'highlight' : 'secondary'}
      selected={status.playing}
      accessibilityHint={status.playing ? t('droneStop') : t('dronePlay')}
      loading={busy}
      onPress={() => void toggle()}
    />
  );
});
