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

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Scaffold, navigation, theming, SQLite schema, record + playback | ✅ done |
| 2 | PCM streaming + `audio-metrics` (YIN, RMS, VAD) with tests | — |
| 3 | Skia live meters, workout player, coach audio | — |
| 4 | On-device STT, WPM/pauses/fillers, fix-tip engine | — |
| 5 | Results deltas, progress charts, streaks, reminders | — |
| 6 | Permissions polish, error states, a11y, release builds | — |

## Stack

Expo SDK 58 (development build, **not** Expo Go) · React Native 0.88 · TypeScript strict · Expo Router ·
Zustand · expo-sqlite · expo-file-system · expo-audio · Jest.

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
    settings.tsx         Delete all data (reminder in Phase 5)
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
| `settings` | key/value (onboarding flag, reminder time, analytics opt-in) |
| `sessions` | one per workout; `mode` full/quick, `status`, `local_date` (for streaks) |
| `recordings` | `kind` baseline/proof/drill, **relative** `file_name`, duration |
| `metrics` | one row per (recording, metric name); units are encoded in the name (`wpm`, `dropoff_db`, …) |

Foreign keys cascade: deleting a session removes its recordings' rows and metrics.
Recording files are stored by relative name because the iOS app-container path changes between app updates.

### Tests

`npm test` runs Jest. Repository tests run against **real SQLite** through Node's built-in `node:sqlite`
module (`src/db/testing/nodeSqliteDb.ts`), behind the same `Db` interface the app uses with expo-sqlite,
so no extra test dependency is needed.

## Known limitations (Phase 1)

- Recordings are AAC `.m4a` at 44.1 kHz mono. Phase 2 switches to 16 kHz mono WAV from the PCM stream so the
  stored file is exactly what the metrics analysed.
- The live level bar uses the recorder's ~10 Hz metering. The Skia meter arrives in Phase 3.
- The warm-up step is a list of upcoming exercises; guided, timed steps arrive in Phase 3.
- No metrics, streaks, charts or reminders yet (Phases 2–5).
- iOS has not been built or run yet (developed on Windows). Needs a Mac or an EAS cloud build.
