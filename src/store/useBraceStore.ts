import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { XP_CONFIG } from '../config/xp.config';
import { atlasService } from '../services/atlasService';
import { createHabitItem, habitService } from '../services/habitService';
import {
  playAllHabitsCompleteSound,
  playHabitTickSound,
  triggerHabitHaptic,
} from '../services/soundService';
import {
  parseDefaultReps,
  parseRestSeconds,
  parseSetCount,
} from '../services/workoutSplitsService';
import type {
  ActiveSessionExercise,
  ActiveSessionSet,
  ActiveWorkoutSession,
  AppSettings,
  ChatMessage,
  Habit,
  HabitCategory,
  HabitDifficulty,
  LevelDefinition,
  MainTab,
  PersonalBests,
  SavedDayExerciseLog,
  SubView,
  UserProfile,
  WorkoutCategory,
  WorkoutSessionLog,
  XpEvent,
} from '../types';
import type { SplitDay, SplitExercise, WorkoutSplit } from '../types/workoutSplits';
import {
  canAwardHabitXp,
  canAwardWorkoutXp,
  checkLevelUp,
  createXpEvent,
  getHabitXp,
  getLevelForXp,
  getStreakMilestoneBonus,
  getWorkoutBaseXp,
  sumXpEvents,
  toLocalDateKey,
} from '../utils/xp';

export interface FloatingXpItem {
  id: string;
  amount: number;
  label: string;
}

export interface PendingLevelUp {
  newLevel: LevelDefinition;
  levelsCrossed: LevelDefinition[];
  atlasMessage: string;
}

export interface SplitDayReceipt {
  baseXpAwarded: number;
  weeklyGoalXpAwarded: number;
  totalXpAwarded: number;
  antiCheatNote?: string;
  leveledUpTo: LevelDefinition | null;
}

interface BraceState {
  profile: UserProfile;
  habits: Habit[];
  archivedHabits: Habit[];
  lastHabitRotationDate: string | null;
  habitRotationCount: number;
  sessions: WorkoutSessionLog[];
  personalBests: PersonalBests;
  xpEvents: XpEvent[];
  chatMessages: ChatMessage[];
  atlasTyping: boolean;
  atlasError: string | null;
  habitsGenerating: boolean;
  habitsError: string | null;
  settings: AppSettings;
  theme: 'dark' | 'light';
  favoriteSplitIds: string[];
  activeSplitId: string;
  activeWorkoutSession: ActiveWorkoutSession | null;
  savedSessionLogs: Record<string, SavedDayExerciseLog[]>;
  activeTab: MainTab;
  subView: SubView;
  selectedSplitId: string | null;
  floatingXpQueue: FloatingXpItem[];
  pendingLevelUp: PendingLevelUp | null;
  isHydrated: boolean;

  // Navigation & Theme
  setTab: (tab: MainTab) => void;
  openSubView: (view: SubView, splitId?: string | null) => void;
  closeSubView: () => void;
  toggleTheme: () => void;
  toggleFavoriteSplit: (id: string) => void;

  // Onboarding & Data Lifecycle
  completeOnboarding: (
    input: Omit<UserProfile, 'avatarInitials' | 'onboardingCompleted' | 'joinedDate' | 'weeklyWorkoutTarget'>,
    options?: { openSplitId?: string; planSummary?: string; safetyNotice?: string | null }
  ) => void;
  reopenOnboarding: () => void;
  deleteOnboardingAnswers: () => void;
  resetAllData: () => void;
  clearChat: () => void;
  updateProfileStats: (patch: Partial<Pick<UserProfile, 'name' | 'heightCm' | 'weightKg' | 'injuriesOrLimits' | 'daysPerWeek' | 'weeklyWorkoutTarget'>>) => void;
  updateCustomGoal: (goalText: string, regenerateHabits?: boolean) => void;

  // Habits & Daily Rotation
  toggleHabitToday: (habitId: string) => void;
  addHabit: (input: { title: string; category: HabitCategory; difficulty: HabitDifficulty; trigger: string }) => void;
  updateHabit: (habitId: string, patch: Partial<Pick<Habit, 'title' | 'category' | 'difficulty' | 'trigger' | 'accepted'>>) => void;
  deleteHabit: (habitId: string) => void;
  checkAndRotateDailyHabits: (force?: boolean, dateKeyOverride?: string) => Promise<boolean>;

  // Workout Splits & Interactive Session Logging
  setActiveSplit: (splitId: string) => void;
  startWorkoutSession: (params: { split: WorkoutSplit; day: SplitDay }) => void;
  toggleSessionTimerPause: () => void;
  updateSessionSet: (slotId: string, setNumber: number, patch: { weightKg?: string; reps?: string }) => void;
  logSessionSet: (slotId: string, setNumber: number) => void;
  swapSessionExercise: (slotId: string, replacement: SplitExercise) => void;
  startRestTimer: (seconds?: number) => void;
  resetRestTimer: () => void;
  finishWorkoutSession: () => SplitDayReceipt | null;
  logSplitDayComplete: (params: {
    splitId: string;
    splitName: string;
    dayTitle: string;
    estimatedMinutes: number;
    category?: WorkoutCategory;
  }) => SplitDayReceipt;

  // Atlas Chat
  sendAtlasMessage: (content: string) => Promise<void>;
  retryAtlasMessage: (messageId: string) => Promise<void>;

  // Levels & Toasts
  dismissFloatingXp: (id: string) => void;
  dismissLevelUp: () => void;

  // Settings
  updateSettings: (patch: Partial<AppSettings>) => void;
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function triggerHaptic(pattern: number | number[] = 18): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported vibration
    }
  }
}

function buildCleanInitialState() {
  const todayKey = toLocalDateKey(new Date());

  const profile: UserProfile = {
    name: '',
    avatarInitials: 'BR',
    goal: 'build_strength',
    customGoalText: '',
    experience: 'beginner',
    daysPerWeek: 3,
    equipment: [],
    injuriesOrLimits: '',
    ageRange: '25_34',
    heightCm: 0,
    weightKg: 0,
    weeklyWorkoutTarget: 3,
    onboardingCompleted: false,
    joinedDate: todayKey,
  };

  const settings: AppSettings = {
    units: 'metric',
    atlasPersonality: 'Balanced',
    simulateAtlasError: false,
    soundEffectsEnabled: true,
  };

  return {
    profile,
    habits: [] as Habit[],
    sessions: [] as WorkoutSessionLog[],
    personalBests: {
      maxSessionVolumeKg: 0,
      maxSessionRpe: 0,
      exerciseMaxVolumeKg: {},
      exerciseMaxRpe: {},
    } satisfies PersonalBests,
    xpEvents: [] as XpEvent[],
    chatMessages: [] as ChatMessage[],
    settings,
  };
}

const initialClean = buildCleanInitialState();

export const useBraceStore = create<BraceState>()(
  persist(
    (set, get) => ({
      profile: initialClean.profile,
      habits: initialClean.habits,
      archivedHabits: [],
      lastHabitRotationDate: null,
      habitRotationCount: 0,
      sessions: initialClean.sessions,
      personalBests: initialClean.personalBests,
      xpEvents: initialClean.xpEvents,
      chatMessages: initialClean.chatMessages,
      atlasTyping: false,
      atlasError: null,
      habitsGenerating: false,
      habitsError: null,
      settings: initialClean.settings,
      theme: 'dark',
      favoriteSplitIds: [],
      activeSplitId: 'split_ppl',
      activeWorkoutSession: null,
      savedSessionLogs: {},
      activeTab: 'home',
      subView: 'none',
      selectedSplitId: null,
      floatingXpQueue: [],
      pendingLevelUp: null,
      isHydrated: true,

      setTab: (tab) => set({ activeTab: tab, subView: 'none', selectedSplitId: null }),

      openSubView: (view, splitId = null) =>
        set({ subView: view, selectedSplitId: splitId ?? null }),

      closeSubView: () => set({ subView: 'none', selectedSplitId: null }),

      toggleTheme: () =>
        set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),

      toggleFavoriteSplit: (id) =>
        set((state) => ({
          favoriteSplitIds: state.favoriteSplitIds.includes(id)
            ? state.favoriteSplitIds.filter((f) => f !== id)
            : [...state.favoriteSplitIds, id],
        })),

      completeOnboarding: (input, options) => {
        const now = new Date();
        const todayKey = toLocalDateKey(now);
        const profile: UserProfile = {
          ...input,
          avatarInitials: makeInitials(input.name),
          weeklyWorkoutTarget: input.daysPerWeek,
          onboardingCompleted: true,
          joinedDate: todayKey,
        };
        const generatedHabits = habitService.generateOnboardingHabits(profile);
        const planText = options?.planSummary
          ? ` I built your workout plan: ${options.planSummary}.`
          : '';
        const safetyText = options?.safetyNotice ? ` ${options.safetyNotice}` : '';
        const introMsg: ChatMessage = {
          id: `chat_intro_${Date.now()}`,
          role: 'atlas',
          content: `Good to meet you, ${profile.name}.${planText} Your answers are saved privately on this device—you can edit or delete them anytime in Profile.${safetyText}`,
          timestamp: now.toISOString(),
          status: 'sent',
        };

        const openSplitId = options?.openSplitId ?? null;

        set({
          profile,
          habits: generatedHabits,
          archivedHabits: [],
          lastHabitRotationDate: todayKey,
          habitRotationCount: 1,
          sessions: [],
          personalBests: {
            maxSessionVolumeKg: 0,
            maxSessionRpe: 0,
            exerciseMaxVolumeKg: {},
            exerciseMaxRpe: {},
          },
          xpEvents: [],
          chatMessages: [introMsg],
          activeTab: openSplitId ? 'workouts' : 'home',
          subView: openSplitId ? 'split_detail' : 'none',
          selectedSplitId: openSplitId,
          pendingLevelUp: null,
        });
      },

      reopenOnboarding: () => {
        set((state) => ({
          profile: {
            ...state.profile,
            onboardingCompleted: false,
          },
        }));
      },

      deleteOnboardingAnswers: () => {
        const fresh = buildCleanInitialState();
        set({
          profile: {
            ...fresh.profile,
            onboardingCompleted: false,
            onboardingAnswers: undefined,
          },
          habits: [],
          archivedHabits: [],
          lastHabitRotationDate: null,
          habitRotationCount: 0,
          sessions: [],
          personalBests: fresh.personalBests,
          xpEvents: [],
          chatMessages: [],
          activeTab: 'home',
          subView: 'none',
          selectedSplitId: null,
          pendingLevelUp: null,
        });
      },

      resetAllData: () => {
        const fresh = buildCleanInitialState();
        set({
          profile: fresh.profile,
          habits: fresh.habits,
          archivedHabits: [],
          lastHabitRotationDate: null,
          habitRotationCount: 0,
          sessions: fresh.sessions,
          personalBests: fresh.personalBests,
          xpEvents: fresh.xpEvents,
          chatMessages: fresh.chatMessages,
          settings: fresh.settings,
          favoriteSplitIds: [],
          activeWorkoutSession: null,
          savedSessionLogs: {},
          activeTab: 'home',
          subView: 'none',
          selectedSplitId: null,
          floatingXpQueue: [],
          pendingLevelUp: null,
        });
      },

      clearChat: () => {
        const name = get().profile.name;
        set({
          chatMessages: [
            {
              id: `chat_fresh_${Date.now()}`,
              role: 'atlas',
              content: `Chat cleared, ${name}. What are we focusing on next—your weekly split, a quick workout, or today's habits?`,
              timestamp: new Date().toISOString(),
              status: 'sent',
            },
          ],
          atlasError: null,
        });
      },

      updateProfileStats: (patch) => {
        set((state) => {
          const nextName = patch.name ?? state.profile.name;
          return {
            profile: {
              ...state.profile,
              ...patch,
              avatarInitials: makeInitials(nextName),
            },
          };
        });
      },

      updateCustomGoal: (goalText, regenerateHabits = true) => {
        const cleaned = goalText.trim();
        set((state) => ({
          profile: {
            ...state.profile,
            customGoalText: cleaned,
          },
        }));
        if (regenerateHabits) {
          void get().checkAndRotateDailyHabits(true);
        }
      },

      checkAndRotateDailyHabits: async (force = false, dateKeyOverride) => {
        const state = get();
        const todayKey = dateKeyOverride ?? toLocalDateKey();
        if (state.habitsGenerating) {
          return false;
        }
        if (!force && !habitService.shouldRotateDailyHabits(state.lastHabitRotationDate, todayKey)) {
          return false;
        }

        const previousAtlas = state.habits.filter((h) => h.source === 'atlas');
        const nextRotationIndex = state.habitRotationCount + 1;

        set({ habitsGenerating: true, habitsError: null });

        try {
          const { habits: freshDailyHabits } = await atlasService.generateAiDailyHabits({
            profile: state.profile,
            dateKey: todayKey,
            rotationIndex: nextRotationIndex,
            previousHabitTitles: previousAtlas.map((h) => h.title),
            simulateError: state.settings.simulateAtlasError,
          });

          const latest = get();
          const latestPrevAtlas = latest.habits.filter((h) => h.source === 'atlas');
          const keptCustom = latest.habits.filter((h) => h.source !== 'atlas');

          // Archive previous Atlas habits that have recorded completions so streak & charts stay intact
          const newlyArchived = latestPrevAtlas.filter((h) => h.completedDates.length > 0);
          const nextArchived = [...newlyArchived, ...latest.archivedHabits];

          const goalLabel = latest.profile.customGoalText
            ? `"${latest.profile.customGoalText}"`
            : 'your fitness goal';
          const rotationMsg: ChatMessage = {
            id: `chat_rotate_${Date.now()}`,
            role: 'atlas',
            content: `New AI habit set ready for ${goalLabel} (${todayKey}): ${freshDailyHabits
              .slice(0, 3)
              .map((h) => h.title)
              .join('; ')}${freshDailyHabits.length > 3 ? ` + ${freshDailyHabits.length - 3} more.` : '.'} Your streak and past completions are preserved.`,
            timestamp: new Date().toISOString(),
            status: 'sent',
          };

          set({
            habits: [...freshDailyHabits, ...keptCustom],
            archivedHabits: nextArchived,
            lastHabitRotationDate: todayKey,
            habitRotationCount: nextRotationIndex,
            habitsGenerating: false,
            habitsError: null,
            chatMessages: [...latest.chatMessages, rotationMsg],
          });

          return true;
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Could not generate new AI habits right now. Please tap Retry.';
          set({
            habitsGenerating: false,
            habitsError: msg,
          });
          return false;
        }
      },

      toggleHabitToday: (habitId) => {
        const state = get();
        const todayKey = toLocalDateKey();
        const target = state.habits.find((h) => h.id === habitId);
        if (!target) return;

        const alreadyDoneToday = target.completedDates.includes(todayKey);

        if (alreadyDoneToday) {
          // Allow unchecking today's mark cleanly while NEVER subtracting XP or levels
          set({
            habits: state.habits.map((h) =>
              h.id === habitId
                ? { ...h, completedDates: h.completedDates.filter((d) => d !== todayKey) }
                : h
            ),
          });
          return;
        }

        const prevXp = sumXpEvents(state.xpEvents);
        const newEvents: XpEvent[] = [];
        const newToasts: FloatingXpItem[] = [];

        const nextHabits = state.habits.map((h) =>
          h.id === habitId
            ? { ...h, completedDates: [...h.completedDates, todayKey] }
            : h
        );

        // 1. Habit XP (once per habit per day anti-cheat)
        if (canAwardHabitXp(habitId, todayKey, state.xpEvents)) {
          const xpAmt = getHabitXp(target.difficulty);
          newEvents.push(
            createXpEvent({
              type: 'habit',
              amount: xpAmt,
              label: target.title,
              dateKey: todayKey,
              referenceId: habitId,
            })
          );
          newToasts.push({
            id: `toast_hab_${Date.now()}`,
            amount: xpAmt,
            label: target.title,
          });
        }

        // 2. All daily habits completed bonus (+25 XP once per day)
        const activeHabits = nextHabits.filter((h) => h.accepted);
        const allCompletedToday =
          activeHabits.length > 0 &&
          activeHabits.every((h) => h.completedDates.includes(todayKey));

        // Play sound & light haptic instantaneously on tick (never on untick)
        const soundEnabled = state.settings.soundEffectsEnabled !== false;
        if (allCompletedToday) {
          playAllHabitsCompleteSound(soundEnabled);
        } else {
          playHabitTickSound(soundEnabled);
        }
        triggerHabitHaptic(allCompletedToday);

        const allBonusAlreadyAwarded = state.xpEvents.some(
          (e) => e.type === 'all_daily_habits' && e.dateKey === todayKey
        );

        if (allCompletedToday && !allBonusAlreadyAwarded) {
          newEvents.push(
            createXpEvent({
              type: 'all_daily_habits',
              amount: XP_CONFIG.bonuses.allDailyHabits,
              label: 'All Daily Habits Completed',
              dateKey: todayKey,
            })
          );
          newToasts.push({
            id: `toast_all_${Date.now() + 1}`,
            amount: XP_CONFIG.bonuses.allDailyHabits,
            label: 'All Habits Bonus',
          });
        }

        // 3. Streak milestone bonus (7, 15, 30 days)
        const newStreak = habitService.calculateCurrentStreak(nextHabits, new Date(), state.archivedHabits);
        const streakBonus = getStreakMilestoneBonus(newStreak);
        const milestoneKey = `streak_${newStreak}`;
        const milestoneAlreadyGiven = state.xpEvents.some(
          (e) => e.type === 'streak_milestone' && e.referenceId === milestoneKey
        );
        const extraMessages: ChatMessage[] = [];

        if (streakBonus > 0 && !milestoneAlreadyGiven) {
          newEvents.push(
            createXpEvent({
              type: 'streak_milestone',
              amount: streakBonus,
              label: `${newStreak}-Day Streak Milestone`,
              dateKey: todayKey,
              referenceId: milestoneKey,
            })
          );
          newToasts.push({
            id: `toast_streak_${Date.now() + 2}`,
            amount: streakBonus,
            label: `${newStreak}-Day Streak`,
          });
          extraMessages.push({
            id: `chat_streak_${Date.now()}`,
            role: 'atlas',
            content: atlasService.getStreakMilestoneMessage(newStreak, state.profile.name),
            timestamp: new Date().toISOString(),
            status: 'sent',
          });
        }

        const mergedEvents = [...newEvents, ...state.xpEvents];
        const nextXp = sumXpEvents(mergedEvents);
        const lvlCheck = checkLevelUp(prevXp, nextXp);

        let pendingLevelUp = state.pendingLevelUp;
        if (lvlCheck.leveledUp) {
          triggerHaptic([24, 50, 36]);
          const congrats = atlasService.getLevelUpMessage(
            lvlCheck.newLevel,
            state.profile.name,
            state.settings.atlasPersonality
          );
          pendingLevelUp = {
            newLevel: lvlCheck.newLevel,
            levelsCrossed: lvlCheck.levelsCrossed,
            atlasMessage: congrats,
          };
          extraMessages.push({
            id: `chat_lvl_${Date.now()}`,
            role: 'atlas',
            content: congrats,
            timestamp: new Date().toISOString(),
            status: 'sent',
          });
        }

        set({
          habits: nextHabits,
          xpEvents: mergedEvents,
          floatingXpQueue: [...state.floatingXpQueue, ...newToasts],
          pendingLevelUp,
          chatMessages:
            extraMessages.length > 0
              ? [...state.chatMessages, ...extraMessages]
              : state.chatMessages,
        });
      },

      addHabit: (input) => {
        const habit = createHabitItem(input);
        set((state) => ({
          habits: [habit, ...state.habits],
        }));
      },

      updateHabit: (habitId, patch) => {
        set((state) => ({
          habits: state.habits.map((h) => (h.id === habitId ? { ...h, ...patch } : h)),
        }));
      },

      deleteHabit: (habitId) => {
        set((state) => ({
          habits: state.habits.filter((h) => h.id !== habitId),
        }));
      },

      setActiveSplit: (splitId) => set({ activeSplitId: splitId }),

      startWorkoutSession: ({ split, day }) => {
        const state = get();
        const sessionKey = `${split.id}::${day.id}`;
        const existing = state.activeWorkoutSession;

        // Resume active session if it's the exact same workout day
        if (existing && existing.sessionKey === sessionKey) {
          set({ activeTab: 'workouts', subView: 'workout_session', selectedSplitId: split.id });
          return;
        }

        const savedLogs = state.savedSessionLogs[sessionKey] ?? [];
        const savedBySlot = new Map<string, SavedDayExerciseLog>();
        savedLogs.forEach((entry, idx) => {
          savedBySlot.set(`${idx}_${entry.exerciseId}`, entry);
          savedBySlot.set(entry.name.toLowerCase(), entry);
        });

        const exercises: ActiveSessionExercise[] = day.exercises.map((ex, idx) => {
          const targetSets = parseSetCount(ex.sets);
          const defaultReps = parseDefaultReps(ex.reps);
          const restSeconds = parseRestSeconds(ex.rest);
          const previous =
            savedBySlot.get(`${idx}_${ex.id}`) ?? savedBySlot.get(ex.name.toLowerCase());
          const sets: ActiveSessionSet[] = Array.from({ length: targetSets }, (_, sIdx) => {
            const prevSet = previous?.sets[sIdx];
            return {
              setNumber: sIdx + 1,
              weightKg: prevSet?.weightKg ?? '',
              reps: prevSet?.reps || defaultReps,
              logged: false,
            };
          });

          return {
            slotId: `${day.id}_slot_${idx}`,
            exerciseId: ex.id,
            name: ex.name,
            originalName: ex.name,
            musclesWorked: ex.musclesWorked,
            equipment: ex.equipment,
            targetSets,
            repRange: ex.reps,
            restLabel: ex.rest,
            restSeconds,
            formTips: ex.formTips,
            sets,
          };
        });

        const now = Date.now();
        const newSession: ActiveWorkoutSession = {
          sessionKey,
          splitId: split.id,
          splitName: split.name,
          splitImage: split.image,
          dayId: day.id,
          dayLabel: day.dayLabel,
          dayTitle: day.title,
          focus: day.focus,
          warmup: day.warmup,
          estimatedMinutes: day.estimatedMinutes,
          xpReward: getWorkoutBaseXp(day.estimatedMinutes),
          startedAt: now,
          pausedElapsedSec: 0,
          isPaused: false,
          restEndAt: null,
          restDurationSec: 90,
          exercises,
          updatedAt: new Date(now).toISOString(),
        };

        set({
          activeSplitId: split.id,
          activeWorkoutSession: newSession,
          activeTab: 'workouts',
          subView: 'workout_session',
          selectedSplitId: split.id,
        });
      },

      toggleSessionTimerPause: () => {
        const session = get().activeWorkoutSession;
        if (!session) return;
        const now = Date.now();
        if (session.isPaused) {
          set({
            activeWorkoutSession: {
              ...session,
              isPaused: false,
              startedAt: now,
              updatedAt: new Date(now).toISOString(),
            },
          });
        } else {
          const added = Math.max(0, Math.floor((now - session.startedAt) / 1000));
          set({
            activeWorkoutSession: {
              ...session,
              isPaused: true,
              pausedElapsedSec: session.pausedElapsedSec + added,
              updatedAt: new Date(now).toISOString(),
            },
          });
        }
      },

      updateSessionSet: (slotId, setNumber, patch) => {
        const state = get();
        const session = state.activeWorkoutSession;
        if (!session) return;

        const nowIso = new Date().toISOString();
        const nextExercises = session.exercises.map((ex) => {
          if (ex.slotId !== slotId) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) =>
              s.setNumber === setNumber ? { ...s, ...patch } : s
            ),
          };
        });

        const updatedSession: ActiveWorkoutSession = {
          ...session,
          exercises: nextExercises,
          updatedAt: nowIso,
        };

        const persistedLogs: SavedDayExerciseLog[] = nextExercises.map((ex) => ({
          exerciseId: ex.exerciseId,
          name: ex.name,
          musclesWorked: ex.musclesWorked,
          equipment: ex.equipment,
          sets: ex.sets,
          updatedAt: nowIso,
        }));

        set({
          activeWorkoutSession: updatedSession,
          savedSessionLogs: {
            ...state.savedSessionLogs,
            [session.sessionKey]: persistedLogs,
          },
        });
      },

      logSessionSet: (slotId, setNumber) => {
        const state = get();
        const session = state.activeWorkoutSession;
        if (!session) return;

        const now = Date.now();
        const nowIso = new Date(now).toISOString();
        let nextRestDuration = 90;

        const nextExercises = session.exercises.map((ex) => {
          if (ex.slotId !== slotId) return ex;
          const clickedSet = ex.sets.find((s) => s.setNumber === setNumber);
          if (!clickedSet) return ex;
          const willLog = !clickedSet.logged;
          nextRestDuration = ex.restSeconds > 0 ? ex.restSeconds : 90;
          const loggedWeight = clickedSet.weightKg;

          let autoFilledNext = false;
          const nextSets = ex.sets.map((s) => {
            if (s.setNumber === setNumber) {
              return {
                ...s,
                logged: willLog,
                loggedAt: willLog ? nowIso : undefined,
              };
            }
            // Auto-fill the logged weight into the very next unlogged set (still editable)
            if (
              willLog &&
              !autoFilledNext &&
              s.setNumber > setNumber &&
              !s.logged &&
              loggedWeight.trim() !== ''
            ) {
              autoFilledNext = true;
              return { ...s, weightKg: loggedWeight };
            }
            return s;
          });

          return { ...ex, sets: nextSets };
        });

        const clickedExercise = nextExercises.find((e) => e.slotId === slotId);
        const clickedNow = clickedExercise?.sets.find((s) => s.setNumber === setNumber);
        const didLog = Boolean(clickedNow?.logged);

        if (didLog) {
          triggerHaptic(18);
        }

        const updatedSession: ActiveWorkoutSession = {
          ...session,
          exercises: nextExercises,
          restDurationSec: didLog ? nextRestDuration : session.restDurationSec,
          restEndAt: didLog ? now + nextRestDuration * 1000 : session.restEndAt,
          updatedAt: nowIso,
        };

        const persistedLogs: SavedDayExerciseLog[] = nextExercises.map((ex) => ({
          exerciseId: ex.exerciseId,
          name: ex.name,
          musclesWorked: ex.musclesWorked,
          equipment: ex.equipment,
          sets: ex.sets,
          updatedAt: nowIso,
        }));

        set({
          activeWorkoutSession: updatedSession,
          savedSessionLogs: {
            ...state.savedSessionLogs,
            [session.sessionKey]: persistedLogs,
          },
        });
      },

      swapSessionExercise: (slotId, replacement) => {
        const state = get();
        const session = state.activeWorkoutSession;
        if (!session) return;

        const nowIso = new Date().toISOString();
        const nextExercises = session.exercises.map((ex) => {
          if (ex.slotId !== slotId) return ex;
          return {
            ...ex,
            exerciseId: replacement.id,
            name: replacement.name,
            musclesWorked: replacement.musclesWorked,
            equipment: replacement.equipment,
            formTips: replacement.formTips,
            repRange: replacement.reps,
            restLabel: replacement.rest,
            restSeconds: parseRestSeconds(replacement.rest),
          };
        });

        set({
          activeWorkoutSession: {
            ...session,
            exercises: nextExercises,
            updatedAt: nowIso,
          },
        });
      },

      startRestTimer: (seconds = 90) => {
        const session = get().activeWorkoutSession;
        if (!session) return;
        const now = Date.now();
        set({
          activeWorkoutSession: {
            ...session,
            restDurationSec: seconds,
            restEndAt: now + seconds * 1000,
            updatedAt: new Date(now).toISOString(),
          },
        });
      },

      resetRestTimer: () => {
        const session = get().activeWorkoutSession;
        if (!session) return;
        set({
          activeWorkoutSession: {
            ...session,
            restEndAt: null,
            restDurationSec: 90,
            updatedAt: new Date().toISOString(),
          },
        });
      },

      finishWorkoutSession: () => {
        const state = get();
        const session = state.activeWorkoutSession;
        if (!session) return null;

        const now = Date.now();
        const nowIso = new Date(now).toISOString();
        const elapsedSec = session.isPaused
          ? session.pausedElapsedSec
          : session.pausedElapsedSec + Math.max(0, Math.floor((now - session.startedAt) / 1000));
        const durationMinutes = Math.max(session.estimatedMinutes, Math.round(elapsedSec / 60));

        const loggedExercises = session.exercises
          .map((ex) => {
            const doneSets = ex.sets
              .filter((s) => s.logged)
              .map((s) => ({
                setNumber: s.setNumber,
                weightKg: Math.max(0, Number(s.weightKg) || 0),
                reps: Math.max(0, Number(s.reps) || 0),
                rpe: 8,
                completed: true,
              }));
            const totalVolumeKg = doneSets.reduce(
              (sum, s) => sum + s.weightKg * s.reps,
              0
            );
            return {
              exerciseId: ex.exerciseId,
              name: ex.name,
              sets: doneSets,
              totalVolumeKg,
              peakRpe: doneSets.length > 0 ? 8 : 0,
            };
          })
          .filter((ex) => ex.sets.length > 0);

        const totalVolumeKg = Math.round(
          loggedExercises.reduce((sum, ex) => sum + ex.totalVolumeKg, 0)
        );

        const persistedLogs: SavedDayExerciseLog[] = session.exercises.map((ex) => ({
          exerciseId: ex.exerciseId,
          name: ex.name,
          musclesWorked: ex.musclesWorked,
          equipment: ex.equipment,
          sets: ex.sets.map((s) => ({ ...s, logged: false })),
          updatedAt: nowIso,
        }));

        const receipt = get().logSplitDayComplete({
          splitId: session.splitId,
          splitName: session.splitName,
          dayTitle: session.dayTitle,
          estimatedMinutes: durationMinutes,
          category: 'Strength',
        });

        // Patch totalVolumeKg and exercises onto the freshly added session
        const updatedSessions = get().sessions.map((item, idx) =>
          idx === 0 && item.workoutId === session.splitId
            ? { ...item, totalVolumeKg, exercises: loggedExercises }
            : item
        );

        set({
          sessions: updatedSessions,
          savedSessionLogs: {
            ...state.savedSessionLogs,
            [session.sessionKey]: persistedLogs,
          },
          activeWorkoutSession: null,
          subView: 'none',
          selectedSplitId: null,
        });

        return receipt;
      },

      logSplitDayComplete: ({
        splitId,
        splitName,
        dayTitle,
        estimatedMinutes,
        category = 'Strength',
      }) => {
        const state = get();
        const todayKey = toLocalDateKey();
        const prevXp = sumXpEvents(state.xpEvents);
        const antiCheat = canAwardWorkoutXp(estimatedMinutes, todayKey, state.xpEvents);
        const baseXpAwarded = antiCheat.allowed ? getWorkoutBaseXp(estimatedMinutes) : 0;

        const sessionId = `sess_${Date.now()}`;
        const label = `${splitName} · ${dayTitle}`;
        const session: WorkoutSessionLog = {
          id: sessionId,
          workoutId: splitId,
          workoutTitle: label,
          category,
          dateKey: todayKey,
          completedAt: new Date().toISOString(),
          durationMinutes: estimatedMinutes,
          totalVolumeKg: 0,
          peakRpe: 8,
          exercises: [],
          baseXpAwarded,
          powerMilestoneXpAwarded: 0,
          powerMilestones: [],
        };

        const newEvents: XpEvent[] = [];
        const newToasts: FloatingXpItem[] = [];

        if (baseXpAwarded > 0) {
          newEvents.push(
            createXpEvent({
              type: 'workout',
              amount: baseXpAwarded,
              label: `${label} (${estimatedMinutes}m)`,
              dateKey: todayKey,
              referenceId: sessionId,
            })
          );
          newToasts.push({
            id: `toast_split_${Date.now()}`,
            amount: baseXpAwarded,
            label: dayTitle,
          });
        }

        const nextSessions = [session, ...state.sessions];
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        const weekStartKey = toLocalDateKey(sevenDaysAgo);
        const sessionsThisWeek = nextSessions.filter((s) => s.dateKey >= weekStartKey).length;
        const weeklyAlreadyAwarded = state.xpEvents.some(
          (e) => e.type === 'weekly_goal' && e.dateKey >= weekStartKey
        );

        let weeklyGoalXpAwarded = 0;
        if (
          sessionsThisWeek >= state.profile.weeklyWorkoutTarget &&
          !weeklyAlreadyAwarded
        ) {
          weeklyGoalXpAwarded = XP_CONFIG.bonuses.weeklyGoalCompleted;
          newEvents.push(
            createXpEvent({
              type: 'weekly_goal',
              amount: weeklyGoalXpAwarded,
              label: `Weekly Training Goal (${state.profile.weeklyWorkoutTarget} sessions)`,
              dateKey: todayKey,
            })
          );
        }

        const mergedEvents = [...newEvents, ...state.xpEvents];
        const nextXp = sumXpEvents(mergedEvents);
        const lvlCheck = checkLevelUp(prevXp, nextXp);

        const extraMessages: ChatMessage[] = [];
        let pendingLevelUp = state.pendingLevelUp;

        if (lvlCheck.leveledUp) {
          triggerHaptic([30, 60, 40]);
          const congrats = atlasService.getLevelUpMessage(
            lvlCheck.newLevel,
            state.profile.name,
            state.settings.atlasPersonality
          );
          pendingLevelUp = {
            newLevel: lvlCheck.newLevel,
            levelsCrossed: lvlCheck.levelsCrossed,
            atlasMessage: congrats,
          };
          extraMessages.push({
            id: `chat_lvl_${Date.now()}`,
            role: 'atlas',
            content: congrats,
            timestamp: new Date().toISOString(),
            status: 'sent',
          });
        } else {
          triggerHaptic(24);
        }

        set({
          sessions: nextSessions,
          xpEvents: mergedEvents,
          floatingXpQueue: [...state.floatingXpQueue, ...newToasts],
          pendingLevelUp,
          chatMessages:
            extraMessages.length > 0
              ? [...state.chatMessages, ...extraMessages]
              : state.chatMessages,
        });

        return {
          baseXpAwarded,
          weeklyGoalXpAwarded,
          totalXpAwarded: baseXpAwarded + weeklyGoalXpAwarded,
          antiCheatNote: antiCheat.allowed ? undefined : antiCheat.reason,
          leveledUpTo: lvlCheck.leveledUp ? lvlCheck.newLevel : null,
        };
      },

      sendAtlasMessage: async (content) => {
        const trimmed = content.trim();
        if (!trimmed) return;

        const state = get();
        const userMsg: ChatMessage = {
          id: `chat_u_${Date.now()}`,
          role: 'user',
          content: trimmed,
          timestamp: new Date().toISOString(),
          status: 'sent',
        };

        const historyWithUser = [...state.chatMessages, userMsg];
        set({
          chatMessages: historyWithUser,
          atlasTyping: true,
          atlasError: null,
        });

        const atlasMsgId = `chat_a_${Date.now()}`;
        let startedStreaming = false;

        try {
          const totalXp = sumXpEvents(state.xpEvents);
          const level = getLevelForXp(totalXp);
          const streak = habitService.calculateCurrentStreak(state.habits, new Date(), state.archivedHabits);

          const res = await atlasService.sendMessage({
            userMessage: trimmed,
            simulateError: state.settings.simulateAtlasError,
            contextInput: {
              profile: state.profile,
              level,
              totalXp,
              streak,
              habits: state.habits,
              recentSessions: state.sessions,
              fullChatHistory: historyWithUser,
              personality: state.settings.atlasPersonality,
            },
            onDelta: (partialText) => {
              if (!partialText) {
                if (startedStreaming) {
                  startedStreaming = false;
                  set((curr) => ({
                    chatMessages: curr.chatMessages.filter((m) => m.id !== atlasMsgId),
                    atlasTyping: true,
                    atlasError: null,
                  }));
                }
                return;
              }
              if (!startedStreaming) {
                startedStreaming = true;
                const streamingMsg: ChatMessage = {
                  id: atlasMsgId,
                  role: 'atlas',
                  content: partialText,
                  timestamp: new Date().toISOString(),
                  status: 'streaming',
                };
                set((curr) => ({
                  chatMessages: [...curr.chatMessages, streamingMsg],
                  atlasTyping: false,
                  atlasError: null,
                }));
              } else {
                set((curr) => ({
                  chatMessages: curr.chatMessages.map((m) =>
                    m.id === atlasMsgId ? { ...m, content: partialText } : m
                  ),
                }));
              }
            },
          });

          set((curr) => {
            const exists = curr.chatMessages.some((m) => m.id === atlasMsgId);
            const updated = exists
              ? curr.chatMessages.map((m) =>
                  m.id === atlasMsgId ? { ...m, content: res.reply, status: 'sent' as const } : m
                )
              : [
                  ...curr.chatMessages,
                  {
                    id: atlasMsgId,
                    role: 'atlas' as const,
                    content: res.reply,
                    timestamp: new Date().toISOString(),
                    status: 'sent' as const,
                  },
                ];
            return {
              chatMessages: updated,
              atlasTyping: false,
              atlasError: null,
            };
          });
        } catch (err) {
          const errMessage =
            err instanceof Error ? err.message : 'Unable to get Atlas response.';
          set((curr) => {
            const withoutPartial = curr.chatMessages.filter((m) => m.id !== atlasMsgId);
            const failedPlaceholder: ChatMessage = {
              id: `chat_err_${Date.now()}`,
              role: 'atlas',
              content: errMessage,
              timestamp: new Date().toISOString(),
              status: 'failed',
              failedPrompt: trimmed,
            };
            return {
              chatMessages: [...withoutPartial, failedPlaceholder],
              atlasTyping: false,
              atlasError: errMessage,
            };
          });
        }
      },

      retryAtlasMessage: async (messageId) => {
        const state = get();
        const target = state.chatMessages.find((m) => m.id === messageId);
        if (!target || !target.failedPrompt) return;

        // Remove failed placeholder and turn off simulated failure after manual retry if user wanted recovery
        const remaining = state.chatMessages.filter((m) => m.id !== messageId);
        set({
          chatMessages: remaining,
          atlasTyping: true,
          atlasError: null,
        });

        const atlasMsgId = `chat_a_${Date.now()}`;
        let startedStreaming = false;

        try {
          const totalXp = sumXpEvents(state.xpEvents);
          const level = getLevelForXp(totalXp);
          const streak = habitService.calculateCurrentStreak(state.habits, new Date(), state.archivedHabits);

          const res = await atlasService.sendMessage({
            userMessage: target.failedPrompt,
            simulateError: false,
            contextInput: {
              profile: state.profile,
              level,
              totalXp,
              streak,
              habits: state.habits,
              recentSessions: state.sessions,
              fullChatHistory: remaining,
              personality: state.settings.atlasPersonality,
            },
            onDelta: (partialText) => {
              if (!partialText) {
                if (startedStreaming) {
                  startedStreaming = false;
                  set((curr) => ({
                    chatMessages: curr.chatMessages.filter((m) => m.id !== atlasMsgId),
                    atlasTyping: true,
                    atlasError: null,
                  }));
                }
                return;
              }
              if (!startedStreaming) {
                startedStreaming = true;
                const streamingMsg: ChatMessage = {
                  id: atlasMsgId,
                  role: 'atlas',
                  content: partialText,
                  timestamp: new Date().toISOString(),
                  status: 'streaming',
                };
                set((curr) => ({
                  chatMessages: [...curr.chatMessages, streamingMsg],
                  atlasTyping: false,
                  atlasError: null,
                }));
              } else {
                set((curr) => ({
                  chatMessages: curr.chatMessages.map((m) =>
                    m.id === atlasMsgId ? { ...m, content: partialText } : m
                  ),
                }));
              }
            },
          });

          set((curr) => {
            const exists = curr.chatMessages.some((m) => m.id === atlasMsgId);
            const updated = exists
              ? curr.chatMessages.map((m) =>
                  m.id === atlasMsgId ? { ...m, content: res.reply, status: 'sent' as const } : m
                )
              : [
                  ...curr.chatMessages,
                  {
                    id: atlasMsgId,
                    role: 'atlas' as const,
                    content: res.reply,
                    timestamp: new Date().toISOString(),
                    status: 'sent' as const,
                  },
                ];
            return {
              chatMessages: updated,
              atlasTyping: false,
              atlasError: null,
              settings: { ...curr.settings, simulateAtlasError: false },
            };
          });
        } catch (err) {
          const errMessage = err instanceof Error ? err.message : 'Retry failed.';
          set((curr) => {
            const withoutPartial = curr.chatMessages.filter((m) => m.id !== atlasMsgId);
            const failedPlaceholder: ChatMessage = {
              id: `chat_err_${Date.now()}`,
              role: 'atlas',
              content: errMessage,
              timestamp: new Date().toISOString(),
              status: 'failed',
              failedPrompt: target.failedPrompt,
            };
            return {
              chatMessages: [...withoutPartial, failedPlaceholder],
              atlasTyping: false,
              atlasError: errMessage,
            };
          });
        }
      },

      dismissFloatingXp: (id) =>
        set((state) => ({
          floatingXpQueue: state.floatingXpQueue.filter((item) => item.id !== id),
        })),

      dismissLevelUp: () => set({ pendingLevelUp: null }),

      updateSettings: (patch) =>
        set((state) => ({
          settings: { ...state.settings, ...patch },
        })),
    }),
    {
      name: 'brace_app_state_v2',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        profile: state.profile,
        habits: state.habits,
        archivedHabits: state.archivedHabits,
        lastHabitRotationDate: state.lastHabitRotationDate,
        habitRotationCount: state.habitRotationCount,
        sessions: state.sessions,
        personalBests: state.personalBests,
        xpEvents: state.xpEvents,
        chatMessages: state.chatMessages,
        settings: state.settings,
        theme: state.theme,
        favoriteSplitIds: state.favoriteSplitIds,
        activeSplitId: state.activeSplitId,
        activeWorkoutSession: state.activeWorkoutSession,
        savedSessionLogs: state.savedSessionLogs,
      }),
    }
  )
);
