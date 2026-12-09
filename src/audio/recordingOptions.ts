import { AudioQuality, IOSOutputFormat, type RecordingOptions } from 'expo-audio';

/**
 * Phase 1 voice preset: mono AAC in .m4a. Small and plays everywhere.
 * Phase 2 replaces this with 16 kHz mono 16-bit WAV from the PCM stream so the
 * file on disk is exactly what the metrics analysed.
 */
export const VOICE_RECORDING: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
  isMeteringEnabled: true,
  android: {
    outputFormat: 'mpeg4',
    audioEncoder: 'aac',
    // Use the voice-recognition source: no AGC/noise suppression, so loudness readings stay honest.
    audioSource: 'voice_recognition',
  },
  ios: {
    outputFormat: IOSOutputFormat.MPEG4AAC,
    audioQuality: AudioQuality.HIGH,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/webm',
    bitsPerSecond: 64000,
  },
};

/** Length of the baseline / proof sentence recording. */
export const BASELINE_SECONDS = 10;
/** Anything shorter is almost certainly an accidental tap. */
export const MIN_RECORDING_MS = 2500;
