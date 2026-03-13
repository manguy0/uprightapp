# Upright — Weekend Productivity Alarm App
## Project Specification

---

## Problem Statement

User oversleeps on weekends (up to 13 hours). The goal is an alarm system that doesn't just wake them up — it keeps verifying they're awake, out of bed, and at their PC for a sustained period. A simple dismiss button is not sufficient.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Mobile app | React Native (Expo), Android only |
| PC web app | HTML/JS/CSS, served by local Node server |
| Backend | Node.js + Express, runs on PC |
| Communication | Local WiFi network (phone and PC on same network) |
| Storage | AsyncStorage (phone), JSON file or SQLite (PC server) |

**No cloud backend.** Everything runs on the home network. The PC's local IP is either hardcoded in the app config or discovered via mDNS.

---

## Architecture Overview

```
[Android Phone]  <──WiFi──>  [PC: Node/Express Server]
      │                              │
      │                        serves PC web app
      │                        generates/validates codes
      │                        stores goals + dream log
      │
  React Native app
  - alarm scheduling
  - lockscreen display
  - goal display
  - tic-tac-toe game
  - dream log entry
  - code entry field
```

### Key API Endpoints (PC Server)

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/goals` | Fetch goals set the night before |
| POST | `/goals` | Save goals for next morning |
| GET | `/code` | Get current valid dismissal code (rotates every 60s) |
| POST | `/code/verify` | Verify a code submitted from phone |
| POST | `/dream` | Save dream log entry |
| GET | `/status` | Current alarm state (for PC web app display) |

---

## Full Alarm Workflow

### Night Before (Setup)
- User opens app and enters goals for the next morning (free text, any number of goals)
- User sets wake time
- Goals are saved to PC server via POST `/goals`
- Goals persist and are displayed on every alarm screen

---

### Alarm 1 — Wake Alarm

**Trigger:** Scheduled wake time (e.g. 8:00 AM)

**Behavior:**
- Full lockscreen takeover (screen on, override silent mode, sound plays)
- Displays current time + all goals prominently
- Sound loops until dismissed

**Dismiss method: Tic-Tac-Toe vs Bot**
- User must WIN a game of tic-tac-toe against a bot to dismiss
- Bot difficulty: **medium** — bot plays a reasonable game but is beatable. It should not play optimally (no minimax). It should make occasional suboptimal moves so the user can win within a few attempts. The bot should never be unbeatable — the point is engagement, not frustration.
- If user loses or draws, board resets and they play again. Alarm keeps sounding until they win.
- No skip or bypass option.

**After Dismiss:**
- Alarm sound stops
- Transition to Dream Log screen

---

### Dream Log (between Alarm 1 and Alarm 2)

- Prompt: *"Do you remember your dream?"*
- Input options (user picks one):
  - **Voice recording** — saves audio file locally
  - **Voice to text** — transcribes and saves as text
  - **Text input** — manual typing
- Skip option available (not required)
- Entry saved to PC server via POST `/dream`
- After save or skip, transitions to "You're up" confirmation screen showing goals

---

### Alarm 2 — First Check-in

**Trigger:** 15 minutes after Alarm 1 dismiss (± random variance of up to 5 minutes, so between 10–20 minutes)

**Behavior:**
- Notification appears (does not need full lockscreen takeover, but should be loud if phone is idle)
- Message: *"Still awake? Enter the code from your PC."*
- If user taps notification: opens app to code entry screen, which shows goals
- If user ignores notification: after **3 minutes** of no response, full alarm sound activates and lockscreen takeover begins
- Alarm keeps sounding until code is entered

**Dismiss method: PC Code Entry**
- User goes to PC, opens the Upright web app (e.g. `http://192.168.x.x:3000`)
- PC web app requires **an interactive action** before revealing the code (see PC Web App section below)
- After completing PC interaction, a 6-digit code is displayed (valid for 60 seconds, then rotates)
- User types code into phone → verified via POST `/code/verify` → alarm dismissed

---

### Alarm 3 — Second Check-in

**Trigger:** 1 hour after Alarm 2 dismiss (± random variance of up to 10 minutes)

**Behavior:** Same as Alarm 2.
- Notification → 3 minute grace period → full alarm if ignored
- Same PC code dismiss flow
- After this alarm is dismissed, the session is considered complete — no further alarms

---

## PC Web App

Served by the Node server at `http://[PC_LOCAL_IP]:3000`

### Pages / Views

**1. Setup View** (`/setup`)
- Input field to enter tomorrow's goals
- Wake time picker
- Saves to server

**2. Dashboard / Active View** (`/`)
- Shows current alarm state (armed / waiting / fired)
- Shows today's goals
- Shows next check-in countdown
- Central area: **interactive challenge** (see below)
- After completing challenge: displays 6-digit dismissal code with 60-second countdown timer
- Code rotates automatically — old codes are invalid

**3. History View** (`/history`) *(nice to have, build last)*
- Past dream logs
- Past goal completions

### PC Interactive Challenge (TBD — decision pending)

Before the dismissal code is shown, the user must complete a short interactive task on the PC that proves physical presence at the keyboard/mouse. The interaction should:
- Take 10–30 seconds
- Require mouse or keyboard input (not just a button click)
- Not be so hard it's frustrating
- Vary between sessions so it can't be done on muscle memory

**Candidate interactions (not yet decided):**
- Reaction test — click a target that appears at a random position within a time window
- Sequence repeat — Simon Says pattern (4–6 steps)
- Typing test — type a short random sentence accurately
- Drag targets — drag labeled items to correct drop zones

> ⚠️ **Decision needed:** Pick one or implement multiple and rotate randomly. Update this spec when decided.

---

## React Native App — Screen Map

```
├── SetupScreen         — goal entry, wake time picker
├── AlarmScreen         — lockscreen alarm + tic-tac-toe
├── DreamScreen         — voice/text dream log
├── AwakeScreen         — goals display, "you're up" confirmation
├── CheckInScreen       — code entry for Alarm 2 / 3
└── SettingsScreen      — PC server IP config, alarm test
```

---

## Android-Specific Requirements

These require careful implementation — emulator behavior will differ from real device:

| Requirement | API / Library |
|---|---|
| Fire alarm while phone is asleep | `expo-task-manager` + `expo-background-fetch` or bare `AlarmManager` via native module |
| Override silent/DND mode | Android `ALARM` stream (requires `USE_EXACT_ALARM` or `SCHEDULE_EXACT_ALARM` permission) |
| Keep screen on during alarm | `expo-keep-awake` |
| Show on lockscreen | `FLAG_SHOW_WHEN_LOCKED` + `FLAG_TURN_SCREEN_ON` via native module |
| Voice recording | `expo-av` |
| Speech to text | `expo-speech` or `@react-native-voice/voice` |
| Local notifications | `expo-notifications` |
| Persistent storage | `@react-native-async-storage/async-storage` |

> ⚠️ True lockscreen override and alarm firing while the device is asleep are the hardest parts of this build. These may require ejecting from Expo managed workflow to bare workflow, or writing a small native Android module. Plan for this.

---

## Configuration File

A `config.js` (or `config.json`) in the app root should contain:

```json
{
  "pcServerIP": "192.168.1.100",
  "pcServerPort": 3000,
  "alarm2VarianceMinutes": 5,
  "alarm3VarianceMinutes": 10,
  "alarm2BaseDelayMinutes": 15,
  "alarm3BaseDelayMinutes": 60,
  "gracePerioBeforeFullAlarmSeconds": 180,
  "codeTTLSeconds": 60,
  "botDifficulty": "medium"
}
```

---

## Build Order (Recommended)

1. **PC Server** — Node/Express, endpoints, code generation/rotation, goal storage
2. **PC Web App** — dashboard, interactive challenge, code display
3. **React Native — Setup + UI screens** — goal entry, basic navigation (test with Expo Go)
4. **React Native — Alarm 1** — tic-tac-toe game, alarm sound
5. **React Native — Dream log** — voice recording, voice-to-text, text input
6. **React Native — Alarm 2 + 3** — notifications, code entry, PC verification
7. **Lockscreen + background alarm** — native Android, most complex, do last
8. **Polish + config screen** — IP setup, testing tools

---

## Open Decisions

- [ ] PC interactive challenge: which interaction type, or rotating mix?
- [ ] Bot difficulty tuning: needs playtesting
- [ ] mDNS vs hardcoded IP for PC server discovery
- [ ] Whether to eject from Expo managed workflow early or attempt managed first
- [ ] iOS support (currently out of scope, Android only)

---

## Testing Notes

- Use a real Android device for all alarm, lockscreen, and notification testing — emulator behavior is unreliable for these features
- Android Studio emulator is fine for UI/layout work
- Test alarm firing with screen locked and app in background from day one — don't leave this until the end
- The PC server can be tested independently with curl or a browser before the app is built
