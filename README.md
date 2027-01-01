# Brace

**Brace** is a dark, minimalist, 100% free fitness coaching, habit tracking, and strength progression app. Everything runs locally on-device with persisted storage, realistic sample data, and zero paywalls or ads.

## Setup & Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` (append `?autostart=1` to jump directly into the pre-seeded sample athlete dashboard).

## Build & Typecheck

```bash
npm run lint
npm run build
```

## Unit Tests

Run all unit tests (XP & level curve boundaries, anti-cheat rules, Power Milestones, notification restart reconciliation, and Atlas multi-turn coach behavior):

```bash
npx --yes tsx --test src/utils/xp.test.ts src/services/notificationService.test.ts src/services/atlasService.test.ts
```

## Architecture & Plugging In a Real Backend Later

All data and intelligence sit behind typed service modules so a real backend or LLM endpoint can be plugged in without touching UI components:

- **AI Coach (`src/services/atlasService.ts` + `src/atlas/systemPrompt.ts`)**:
  Replace `atlasService.sendMessage` with an API call forwarding `payloadSent.systemPrompt`, `payloadSent.contextBlock`, `payloadSent.recentHistory` (last 20 messages), and `payloadSent.userMessage`.
- **Habits (`src/services/habitService.ts`)**:
  Swap sample/local habit helpers with remote sync endpoints while preserving `HabitServiceContract`.
- **Workouts (`src/services/workoutService.ts`)**:
  Replace `WORKOUT_LIBRARY` and `buildCustomAtlasPlan` with server-backed workout catalog/program endpoints.
- **Notifications (`src/services/notificationService.ts`)**:
  Connect `scheduleHabitNotifications`, `reconcileSchedulesOnBoot`, and `NOTIFICATION_TRAY_ACTIONS` (`SNOOZE_15`, `MARK_DONE`) directly to `expo-notifications` + `expo-task-manager` on native iOS/Android builds.
- **XP & Level Curve (`src/config/xp.config.ts` & `src/utils/xp.ts`)**:
  Single source of truth for habit/workout XP, Power Milestone RPE & Volume PB bonuses, anti-cheat daily caps, and the 7-tier level curve (`Recruit` through `Immortal`).
