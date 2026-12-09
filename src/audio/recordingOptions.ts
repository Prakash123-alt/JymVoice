/** Takes are recorded as 16 kHz mono WAV from the PCM stream (see useStreamRecorder). */

/** Length of the baseline / proof sentence recording. */
export const BASELINE_SECONDS = 10;
/** Anything shorter is almost certainly an accidental tap. */
export const MIN_RECORDING_MS = 2500;
