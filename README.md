# VoiceGym (working name)

A 5-minute daily vocal warm-up and speaking-clarity coach. Record a baseline sentence, do a short guided
warm-up, re-record, and compare before/after.

**📲 Download for Android:** [voicegym.apk](https://github.com/Prakash123-alt/JymVoice/releases/latest/download/voicegym.apk)
— standalone, works offline, no laptop needed. Rebuilt automatically on every push to `main`.

- **₹0 running cost**: no paid APIs, no server.
- **Private**: all audio is recorded, processed and stored on the device. Nothing is uploaded.
- **Offline-first**: the whole workout works without internet.
- **Honest metrics only**: pace, pauses, volume drop-off, pitch steadiness. No "resonance" or
  "pronunciation" scores.

## Voice Gym Coach

A daily coach for singers, speakers, actors, teachers and beginners, built as **on-device rules** (no AI, no
network) in `src/coach/`. The app's text and every exercise are available in **English, Hindi and Telugu**.

- **Daily check-in:** voice 1–5, body (tense / normal / energised), red-flag symptoms, dizziness, and heavy voice
  use later today. The answers set the intensity: GENTLE, NORMAL or CHALLENGE. A performance later caps it at NORMAL.
- **Safety:** pain, burning, a lump feeling, sudden voice loss, coughing blood or long hoarseness stop the session
  and advise an ENT doctor or speech-language pathologist. Dizziness drops all breath work, at check-in or mid-session.
  Breath-hold walking (BR4) is CHALLENGE-only and is disabled by any health flag.
- **Exercise library:** B1–B3, BR1–BR4, R1–R5, RA1–RA2, C1–C2, plus the transfer step (`library.ts`).
- **Session builder:** Body → Breath (BR1 always first) → Resonance → Range → Transfer → Cool down, using the
  10-minute time table scaled to 5/10/15/20 min. Range is skipped on GENTLE days and in a beginner's first week.
  Without a straw, straw work is swapped for lip trills or humming. The same exercise set is never used more than
  3 days in a row. Pitch work can be anchored to Sa with a built-in tanpura drone, synthesised on the phone
  for the user's chosen Sa (C–B). Mirror checks appear in posture, breath and tongue exercises for users who have
  a mirror. Health notes are scanned for keywords (asthma, BP, pregnancy, heart, dizziness, in EN/HI/TE) and
  count as ticked health boxes.
- **Progression:** an exercise levels up after 3 sessions in a row answered "yes (easy and even)". The hiss ladder
  goes 12 → 16 → 20 → 24 counts and moves up after a single even session, as the spec asks; and NG-siren glides widen from a fifth → an octave → full range.
- **Live mode:** one exercise and one instruction at a time, with the "why", the sensory cue, mistakes to watch
  for, a timer and one quick yes / mostly / no question. Plans can be shared as JSON in the coach schema
  (`SessionPlan` in `types.ts`, plus a `feedback_question` per exercise).
- **Spoken guidance:** optional read-aloud of each instruction and question with the phone's text-to-speech
  (`en-IN`, `hi-IN`, `te-IN`; Hindi/Telugu need those voices installed on the phone).
- **Measure with the microphone:** for the hiss, lip trill, sirens and steady-tone exercises the app can listen
  (16 kHz PCM stream, analysed live, never saved) and report evenness, pitch steadiness or range, then suggest a
  yes / mostly / no answer. Code: `src/audio-metrics/` (RMS, YIN pitch, summaries) with unit tests.
- **Speaking check (1 min, `src/app/talk.tsx`):** talk freely on a topic. The phone's speech recogniser
  (`expo-speech-recognition`, on-device by default; online only if the user opts in for that check) gives the
  transcript, word count and filler words (EN/HI/TE lists, code-mixed English included). The recogniser's audio
  is analysed for pace, pauses, loudness, ending energy and pitch variety, then deleted. Fix-tips follow.
- **Measured before/after:** takes are recorded as 16 kHz WAV from the PCM stream and measured as they are
  recorded (pace from the script's word count, pauses, loudness, end-of-sentence drop-off, pitch variety). The
  results screen shows before → after with better / worse / same, plus tips (`src/audio-metrics/speech.ts`).
- **Streaks, charts, reminders:** current and best streak on Home; minutes per day (14 days) and hiss-evenness
  trend on Progress; an optional daily local notification at a chosen time (Settings).

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Scaffold, navigation, theming, SQLite schema, record + playback | ✅ done |
| C | Voice Gym Coach: check-in, safety, library, builder, progression, live mode, EN/HI/TE | ✅ done |
| 2 | PCM streaming + `audio-metrics` (YIN, RMS, evenness, range) with tests | ✅ done (coach exercises) |
| 3 | Live meters, spoken guidance, tanpura drone | ✅ done (View-based meters, no Skia) |
| 4 | On-device STT, WPM/pauses/fillers, fix-tip engine | ✅ done |
| 5 | Results deltas, progress charts, streaks, reminders | ✅ done |
| 6 | Permissions polish, error states, a11y, release builds | — |

## Stack

Expo SDK 58 (development build, **not** Expo Go) · React Native 0.88 · TypeScript strict · Expo Router ·
Zustand · expo-sqlite · expo-file-system · expo-audio · @react-native-vector-icons/material-icons · Jest.

## Setup

Requirements: Node 20+ (tested on 24), JDK 17+, Android SDK (Android) / macOS with Xcode 16+ (iOS).

```bash
npm install
npm run check        # typecheck + lint + unit tests
```

### Android dev build

```bash
npm run android      # = expo run:android — generates ./android, builds, installs on device/emulator
npm start            # Metro for the dev client (if the app is already installed)
```

Without a Mac or local Android toolchain, use cloud builds: `npx eas-cli@latest build --profile development`.

### iOS dev build (macOS only)

```bash
npm run ios          # = expo run:ios — generates ./ios, runs pod install, builds for simulator
npm run ios -- --device   # physical iPhone (needs a signing team in Xcode)
```

The microphone does not work in the iOS Simulator on some Macs; test recording on a real device.

`android/` and `ios/` are generated (Continuous Native Generation) and git-ignored. Configure native
behaviour in `app.json` / config plugins only.

## Architecture

```
src/
  app/                 Expo Router screens (every file is a route)
    _layout.tsx          SQLiteProvider (runs migrations) → settings hydration → Stack
    index.tsx            Home
    onboarding.tsx       One skippable screen
    workout.tsx          Workout player (Phase 1: baseline → warm-up list → proof)
    results/[sessionId]  Before/after
    progress.tsx         Day 1 vs latest, session history
    settings.tsx         Language, read-aloud, daily reminder, delete all data
  audio/               Recording hook, recording presets, on-device file storage
  components/          UI primitives (Screen, Button, Card, AppText), players, recorder UI
  content/             Practice text and workout plans (edit copy here, not in screens)
  db/                  Schema migrations, typed repositories, Db interface
  services/            Operations spanning DB + filesystem (save take, delete all data)
  state/               Zustand stores (settings, workout, playback)
  theme/               Design tokens, light/dark palettes
```

```mermaid
flowchart LR
  Mic[[Microphone]] --> Rec[expo-audio recorder]
  Rec -->|temp .m4a| Store[recordingStore\n documents/recordings]
  Store --> Svc[services/recordings]
  Svc --> Repo[db/repositories]
  Repo --> SQLite[(SQLite\nvoicegym.db)]
  UI[Screens] --> Zustand[(Zustand stores)]
  UI --> Repo
  UI --> Player[expo-audio player]
  Store --> Player
```

Phase 2 will add a native PCM stream → off-JS-thread metrics → ≤30 Hz frames to the UI.

### Data model (SQLite, `PRAGMA user_version` migrations)

| Table | Purpose |
|---|---|
| `settings` | key/value (onboarding flag, language, coach profile, read-aloud, reminder time) |
| `talk_checks` | one per speaking check: language, topic, transcript, fillers JSON, analysis JSON (no audio) |
| `sessions` | one per workout; `mode` full/quick, `status`, `local_date` (for streaks) |
| `recordings` | `kind` baseline/proof/drill, **relative** `file_name`, duration |
| `metrics` | one row per (recording, metric name); units are encoded in the name (`wpm`, `dropoff_db`, …) |
| `coach_sessions` | one per coach session: check-in JSON, generated plan JSON, intensity, status |
| `exercise_feedback` | one yes / mostly / no answer per (session, exercise), plus optional `metrics_json` from the mic check; progression is replayed from these |

Foreign keys cascade: deleting a session removes its recordings' rows and metrics.
Recording files are stored by relative name because the iOS app-container path changes between app updates.

### Tests

`npm test` runs Jest. Repository tests run against **real SQLite** through Node's built-in `node:sqlite`
module (`src/db/testing/nodeSqliteDb.ts`), behind the same `Db` interface the app uses with expo-sqlite,
so no extra test dependency is needed.

## Known limitations

- Recordings are AAC `.m4a` at 44.1 kHz mono. Phase 2 switches to 16 kHz mono WAV from the PCM stream so the
  stored file is exactly what the metrics analysed.
- Recordings made before this version have no measurements; their results screen offers listening only.
- Filler counts are a lower bound: recognisers often drop "um"/"uh". Offline recognition needs the language
  pack installed (Google › Voice › Offline speech recognition), otherwise the user can opt into online.
- Microphone measurements are approximations for practice feedback, not clinical measurements.
- Hindi and Telugu text was machine-written and should be reviewed by native speakers.
- iOS has not been built or run yet (developed on Windows). Needs a Mac or an EAS cloud build.
