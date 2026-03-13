# Upright Alarm App

## What This Is
Daily alarm app with two alarm types. **Standard**: normal offline alarm, optional tic-tac-toe dismiss. **Upright**: full wakefulness verification (tic-tac-toe → dream log → PC check-ins with 6-digit code after Simon Says). React Native bare workflow Android app + Node/Express PC server on local WiFi.

## Testing directly connected to Android
cd mobile && npx react-native run-android

## Project Structure
```
alarmapp/
├── server/                    # Node/Express PC server (port 3000)
│   ├── src/index.js           # Entry, serves static + API
│   ├── src/store.js           # JSON file storage
│   ├── src/codeManager.js     # 6-digit rotating code (60s TTL)
│   ├── src/routes/            # goals, code, dream, status
│   └── public/                # PC web app (dashboard + Simon Says w/ audio tones + setup)
├── mobile/
│   ├── App.tsx                # Navigation, alarm intent detection, standard+Upright routing
│   ├── src/screens/
│   │   ├── SetupScreen.js     # Alarm list with enable/disable toggles
│   │   ├── AlarmEditScreen.js # Create/edit alarm (type, time, days, dismiss, goals)
│   │   ├── AlarmScreen.js     # Alarm firing (simple dismiss / tic-tac-toe / Upright)
│   │   ├── DreamScreen.js     # Dream log (text or voice recording)
│   │   ├── AwakeScreen.js     # Post-dismiss (different message for standard vs Upright)
│   │   ├── CheckInScreen.js   # 6-digit code entry with retry focus
│   │   ├── SettingsScreen.js  # Server IP, sound picker, check-in timing
│   │   └── DreamJournalScreen.js # View/add/delete dreams, works offline
│   ├── src/components/TicTacToe.js
│   ├── src/services/
│   │   ├── api.js             # Server API + offline dream storage (local-first)
│   │   ├── alarmService.js    # Upright + standard alarm scheduling, widget updates
│   │   └── alarmConfigService.js # CRUD for alarm configs in AsyncStorage
│   ├── src/config.js          # Default IP/port
│   └── android/app/src/main/java/com/uprightmobile/
│       ├── alarm/AlarmModule.kt    # Native module: alarms, sound, recording, audio focus, widget
│       ├── alarm/AlarmReceiver.kt  # BroadcastReceiver: alarm triggers + notification
│       ├── alarm/AlarmService.kt   # Foreground service: alarm sound playback
│       ├── alarm/AlarmWidgetProvider.kt # Widget: next alarm time + type (standard/Upright)
│       ├── alarm/AlarmPackage.kt   # ReactPackage
│       ├── MainActivity.kt         # Lockscreen flags + keyguard dismiss
│       └── MainApplication.kt
├── SPEC.md                    # Full specification
└── dev.md                     # Game ideas + task list
```

## Build & Deploy
- **Debug**: `cd mobile/android && ./gradlew assembleDebug` then `adb install -r app/build/outputs/apk/debug/app-debug.apk`
- **Release**: `./gradlew assembleRelease` then `adb install app/build/outputs/apk/release/app-release.apk`
- If replacing: `adb uninstall com.uprightmobile`
- Windows CMD: use `gradlew.bat assembleRelease` (no `./` prefix)
- Release keystore: `app/upright-release.keystore` (alias: upright, pass: upright1234)
- Server: `cd server && node src/index.js`
- PC IP: 192.168.1.210, configurable in Settings screen

## Build Constraints
- Gradle 8.13 (9.0 has JvmVendorSpec compat issues)
- async-storage v2.1.2 (v3 JitPack timeout)
- No @react-native-voice/voice (AndroidX conflicts) — native SpeechRecognizer instead
- No react-native-audio-recorder-player (broken dep) — native MediaRecorder instead
- AbortSignal.timeout not supported in Hermes — use AbortController + setTimeout
- Package: com.uprightmobile

## Completed Work
- **Two alarm classes**: Standard (offline, simple/game dismiss) + Upright (full workflow with server)
- **Alarm config system**: AsyncStorage-based configs with unique numIds, recurring day scheduling
- **SetupScreen**: alarm list UI with toggle switches, type badges, day labels
- **AlarmEditScreen**: type selector, numeric time input (auto-colon), day-of-week toggles, dismiss type, goals
- **Alarm ID scheme**: Upright uses request codes 7001-7003, standard uses 8000+numId (intent extra carries full ID)
- **Standard alarm flow**: fires → AlarmScreen (simple dismiss or tic-tac-toe) → DreamScreen → AwakeScreen
- **Upright alarm flow**: fires → AlarmScreen (tic-tac-toe) → DreamScreen → AwakeScreen → CheckIn1 → CheckIn2
- **Dream logging on all alarms** (not just Upright), skipped entries filtered from journal
- **Offline dream journal**: saves to AsyncStorage first (instant), syncs to server when connected, local-first reads
- **Simon Says audio**: Web Audio oscillator tones per color (red=261Hz, green=329Hz, blue=415Hz, yellow=523Hz)
- **Audio focus**: AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE before alarm sound, abandoned on stop
- **Foreground service**: AlarmService.kt keeps alarm sound alive (survives BroadcastReceiver lifecycle)
- **Widget**: shows next alarm time + type label (Upright purple / Standard green), updates on any schedule/cancel
- **Keyboard handling**: all screens with text input have Keyboard listeners + dynamic padding
- **CheckIn focus retry**: delayed focus at 500/1500/3000ms + AppState listener for lockscreen edge case
- **API timeout**: all fetch calls have 5s AbortController timeout (prevents offline hangs)
- Native Android: AlarmManager.setAlarmClock, FLAG_SHOW_WHEN_LOCKED, USAGE_ALARM
- Lockscreen display: full-screen intent notification + KeyguardManager.requestDismissKeyguard
- Dream journal: view/add/delete entries, audio playback with progress bar
- PC web app: Simon Says challenge with tones → reveals rotating 6-digit code
- Settings: server IP/port, alarm sound picker, check-in timing config
- Release APK built and signed

## TODO (Next Session)
1. **Different games/challenges** — see dev.md for ideas (math, memory match, barcode scan, etc.)
2. **Host server on Ubuntu** — move from Windows PC to local Ubuntu server, connect over VPN

## Key Patterns
- **Alarm detection**: intent-based via `getLastAlarmIntent()` polled on mount (500/1500/3000/5000ms retry) + native `alarmFired` event + AppState 'active'
- **Standard vs Upright routing**: App.tsx checks `alarmId >= 8000` for standard, looks up config by `numId = alarmId - 8000`
- **Recurring alarms**: `getNextOccurrence(days, timeStr)` finds soonest future day+time; one-shot alarms auto-disable after firing
- **AlarmModule companion**: static MediaPlayer refs (mediaPlayer for alarm, audioPlayer for dream playback), AudioFocusRequest
- **Widget data**: `updateWidgetState(armed, timeMs, type)` writes to SharedPreferences, widget reads on update
- **Offline dreams**: `saveDream()` writes to AsyncStorage key `localDreams`, fire-and-forget sync. `getDreams()` returns local instantly, `getDreamsWithSync()` tries server in background. Local entries tagged `_local` for UI handling.
- **Alarm configs**: AsyncStorage key `alarmConfigs` — JSON array with id, type, time, days, enabled, dismissType, goals, numId
- Sound picker uses ScrollView + .map() (not FlatList) to avoid nested VirtualizedList warning
- Bot difficulty: 40% smart / 60% random moves (no minimax)
- Check-in timing stored in AsyncStorage, read by alarmService.js
