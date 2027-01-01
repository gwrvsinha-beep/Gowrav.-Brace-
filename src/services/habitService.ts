import type {
  ExperienceLevel,
  FitnessGoal,
  Habit,
  HabitCategory,
  HabitDifficulty,
  UserProfile,
} from '../types';
import { addDaysToLocalDateKey, toLocalDateKey } from '../utils/xp';

export interface DailyHabitTemplate {
  title: string;
  category: HabitCategory;
  difficulty: HabitDifficulty;
  trigger: string;
  domains: Array<'running' | 'strength' | 'fat_loss' | 'mobility' | 'sleep' | 'core' | 'consistency' | 'universal'>;
  avoidLimits?: string[];
}

export interface GenerateDailyHabitsParams {
  profile: Pick<UserProfile, 'goal' | 'customGoalText' | 'experience' | 'injuriesOrLimits'>;
  dateKey?: string;
  rotationIndex?: number;
  previousHabitTitles?: string[];
}

export interface HabitServiceContract {
  generateOnboardingHabits(
    profile: Pick<UserProfile, 'goal' | 'customGoalText' | 'experience' | 'injuriesOrLimits'>
  ): Habit[];
  generateDailyHabitsForGoal(params: GenerateDailyHabitsParams): Habit[];
  shouldRotateDailyHabits(lastRotationDate: string | null, todayKey?: string): boolean;
  createSampleHabits(referenceDate?: Date): Habit[];
  calculateCurrentStreak(habits: Habit[], referenceDate?: Date, archivedHabits?: Habit[]): number;
  calculateSuccessRate(
    habits: Habit[],
    daysWindow?: number,
    referenceDate?: Date,
    archivedHabits?: Habit[]
  ): number;
  getLastNDaysCompletions(
    habits: Habit[],
    days?: number,
    referenceDate?: Date,
    archivedHabits?: Habit[]
  ): Array<{ dateKey: string; label: string; completedCount: number; totalCount: number }>;
  getTopCategory(habits: Habit[], archivedHabits?: Habit[]): {
    category: HabitCategory;
    completionCount: number;
  };
}

/**
 * Curated pool of small, trigger-anchored daily habits.
 * Atlas picks a fresh non-repeating combination every day tailored to the user's typed goal.
 */
const DAILY_HABIT_POOL: DailyHabitTemplate[] = [
  // Running / Cardio / Endurance
  { title: '10-minute easy conversational jog', category: 'Health & Fitness', difficulty: 'medium', trigger: 'after work', domains: ['running'], avoidLimits: ['knee', 'ankle'] },
  { title: '5-minute calf & ankle mobility prep', category: 'Mobility', difficulty: 'easy', trigger: 'before running', domains: ['running'] },
  { title: 'Practice 4-count nasal breathing walk (12 min)', category: 'Health & Fitness', difficulty: 'easy', trigger: 'after lunch', domains: ['running', 'fat_loss'] },
  { title: 'Complete 3 × 20s tall-posture stride drills', category: 'Health & Fitness', difficulty: 'medium', trigger: 'post-workout', domains: ['running'], avoidLimits: ['knee', 'ankle'] },
  { title: 'Foam-roll calves and quads for 6 minutes', category: 'Mobility', difficulty: 'easy', trigger: 'after dinner', domains: ['running'] },
  { title: 'Track resting heart rate upon waking', category: 'Health & Fitness', difficulty: 'easy', trigger: 'upon waking', domains: ['running', 'consistency'] },
  { title: '15-minute incline or brisk power walk', category: 'Health & Fitness', difficulty: 'medium', trigger: 'after lunch', domains: ['running', 'fat_loss'] },
  { title: 'Drink 500 ml water with electrolytes pre-run', category: 'Nutrition', difficulty: 'easy', trigger: 'after breakfast', domains: ['running', 'universal'] },
  { title: 'Set out running shoes and socks tonight', category: 'Mindset', difficulty: 'easy', trigger: 'before bed', domains: ['running', 'consistency'] },
  { title: '8-minute single-leg balance & glute activation', category: 'Mobility', difficulty: 'easy', trigger: 'midday break', domains: ['running', 'mobility'] },

  // Strength / Pull-ups / Muscle / Hypertrophy
  { title: 'Log every working set, weight, and RPE', category: 'Health & Fitness', difficulty: 'medium', trigger: 'post-workout', domains: ['strength'] },
  { title: '2 × 30s active dead hang for grip & shoulders', category: 'Health & Fitness', difficulty: 'easy', trigger: 'midday break', domains: ['strength'], avoidLimits: ['shoulder'] },
  { title: '15 slow scapular push-ups with full protraction', category: 'Health & Fitness', difficulty: 'easy', trigger: 'after morning coffee', domains: ['strength'], avoidLimits: ['shoulder'] },
  { title: 'Hit 35g+ protein at your first meal', category: 'Nutrition', difficulty: 'medium', trigger: 'after breakfast', domains: ['strength', 'fat_loss', 'universal'] },
  { title: 'Practice 2 controlled eccentric pull-up negatives', category: 'Health & Fitness', difficulty: 'hard', trigger: 'post-workout', domains: ['strength'], avoidLimits: ['shoulder', 'elbow'] },
  { title: '5-minute creatine + 500 ml water', category: 'Nutrition', difficulty: 'easy', trigger: 'after breakfast', domains: ['strength'] },
  { title: '2 sets of 12 tempo bodyweight squats', category: 'Health & Fitness', difficulty: 'easy', trigger: 'midday break', domains: ['strength', 'consistency'], avoidLimits: ['knee'] },
  { title: 'Stretch lats and pecs for 6 minutes', category: 'Mobility', difficulty: 'easy', trigger: 'after dinner', domains: ['strength', 'mobility'] },
  { title: 'Eat a whole-food protein snack post-training', category: 'Nutrition', difficulty: 'easy', trigger: 'post-workout', domains: ['strength', 'universal'] },
  { title: 'Perform 3 × 20s hollow-body brace holds', category: 'Health & Fitness', difficulty: 'medium', trigger: 'after work', domains: ['strength', 'core'] },
  { title: '10 slow band pull-aparts × 2 sets', category: 'Mobility', difficulty: 'easy', trigger: 'after morning coffee', domains: ['strength', 'mobility'] },
  { title: 'Prep tomorrow’s gym bag and training plan', category: 'Mindset', difficulty: 'easy', trigger: 'before bed', domains: ['strength', 'consistency'] },

  // Fat Loss / Lean / Conditioning
  { title: '20-minute brisk daylight walk', category: 'Health & Fitness', difficulty: 'medium', trigger: 'after lunch', domains: ['fat_loss', 'consistency'] },
  { title: 'Fill half your dinner plate with greens', category: 'Nutrition', difficulty: 'easy', trigger: 'after dinner', domains: ['fat_loss', 'universal'] },
  { title: '8,500+ daily steps', category: 'Health & Fitness', difficulty: 'hard', trigger: 'after dinner', domains: ['fat_loss', 'running'], avoidLimits: ['knee'] },
  { title: 'Drink a full glass of water before every meal', category: 'Nutrition', difficulty: 'easy', trigger: 'after breakfast', domains: ['fat_loss', 'universal'] },
  { title: '12-minute post-dinner digestion walk', category: 'Health & Fitness', difficulty: 'easy', trigger: 'after dinner', domains: ['fat_loss', 'consistency'] },
  { title: 'Swap one sugary drink for sparkling water', category: 'Nutrition', difficulty: 'easy', trigger: 'midday break', domains: ['fat_loss'] },
  { title: 'Kitchen closed 2 hours before sleep', category: 'Nutrition', difficulty: 'hard', trigger: 'after dinner', domains: ['fat_loss', 'sleep'] },
  { title: 'Pack a protein-rich snack for midday', category: 'Nutrition', difficulty: 'easy', trigger: 'after breakfast', domains: ['fat_loss', 'strength'] },
  { title: 'Take the stairs for every trip under 4 floors', category: 'Health & Fitness', difficulty: 'easy', trigger: 'midday break', domains: ['fat_loss', 'consistency'], avoidLimits: ['knee'] },

  // Mobility / Flexibility / Posture / Back
  { title: '10-minute hip & thoracic mobility flow', category: 'Mobility', difficulty: 'easy', trigger: 'midday break', domains: ['mobility', 'universal'] },
  { title: '5-minute deep squat and ankle opener', category: 'Mobility', difficulty: 'easy', trigger: 'after morning coffee', domains: ['mobility'], avoidLimits: ['knee'] },
  { title: '90/90 hip switches: 10 slow reps each side', category: 'Mobility', difficulty: 'easy', trigger: 'after dinner', domains: ['mobility'] },
  { title: 'Open-book thoracic rotations: 8 per side', category: 'Mobility', difficulty: 'easy', trigger: 'upon waking', domains: ['mobility', 'universal'] },
  { title: '3-minute doorway chest & shoulder stretch', category: 'Mobility', difficulty: 'easy', trigger: 'midday break', domains: ['mobility'] },
  { title: '8 slow segmental cat-camel spine waves', category: 'Mobility', difficulty: 'easy', trigger: 'upon waking', domains: ['mobility'] },
  { title: '4-minute legs-up-the-wall recovery hold', category: 'Sleep & Recovery', difficulty: 'easy', trigger: 'before bed', domains: ['mobility', 'sleep'] },
  { title: 'Elevated pigeon stretch: 45s per side', category: 'Mobility', difficulty: 'medium', trigger: 'after dinner', domains: ['mobility'] },
  { title: 'Controlled shoulder CARs: 5 slow circles/arm', category: 'Mobility', difficulty: 'easy', trigger: 'after morning coffee', domains: ['mobility'] },

  // Core / Abs / Stability
  { title: '2 sets of 30s side plank per side', category: 'Health & Fitness', difficulty: 'medium', trigger: 'after lunch', domains: ['core', 'strength'] },
  { title: 'Slow tempo deadbugs: 10 reps per side', category: 'Health & Fitness', difficulty: 'easy', trigger: 'after morning coffee', domains: ['core', 'mobility'] },
  { title: 'Bird-dog stability holds: 8 reps per side', category: 'Mobility', difficulty: 'easy', trigger: 'upon waking', domains: ['core', 'mobility'] },
  { title: '45-second RKC max-tension plank', category: 'Health & Fitness', difficulty: 'hard', trigger: 'post-workout', domains: ['core', 'strength'] },
  { title: '6-minute diaphragmatic rib-stack breathing', category: 'Sleep & Recovery', difficulty: 'easy', trigger: 'before bed', domains: ['core', 'sleep'] },

  // Sleep & Recovery
  { title: 'Phone outside bedroom before sleep', category: 'Sleep & Recovery', difficulty: 'hard', trigger: 'before bed', domains: ['sleep', 'universal'] },
  { title: 'Screens off and dim lights 30 min early', category: 'Sleep & Recovery', difficulty: 'medium', trigger: 'before bed', domains: ['sleep', 'universal'] },
  { title: '10 minutes of outdoor morning sunlight', category: 'Sleep & Recovery', difficulty: 'easy', trigger: 'upon waking', domains: ['sleep', 'consistency', 'universal'] },
  { title: 'Cut caffeine 8 hours before bedtime', category: 'Sleep & Recovery', difficulty: 'medium', trigger: 'after lunch', domains: ['sleep'] },
  { title: 'Write 1 line on today’s win and tomorrow’s plan', category: 'Mindset', difficulty: 'easy', trigger: 'before bed', domains: ['sleep', 'consistency'] },
  { title: '5 minutes of slow 4-7-8 box breathing', category: 'Sleep & Recovery', difficulty: 'easy', trigger: 'before bed', domains: ['sleep', 'mobility'] },

  // Universal & Consistency
  { title: 'Drink 500 ml water + pinch of salt', category: 'Nutrition', difficulty: 'easy', trigger: 'upon waking', domains: ['universal', 'consistency'] },
  { title: '5-minute desk stand & shoulder roll break', category: 'Mobility', difficulty: 'easy', trigger: 'midday break', domains: ['consistency', 'universal'] },
  { title: 'Eat one serving of colorful berries or veggies', category: 'Nutrition', difficulty: 'easy', trigger: 'after breakfast', domains: ['consistency', 'universal'] },
  { title: 'Take 10 slow deep breaths before checking email', category: 'Mindset', difficulty: 'easy', trigger: 'after morning coffee', domains: ['consistency', 'sleep'] },
  { title: 'Write down your exact workout time for tomorrow', category: 'Mindset', difficulty: 'easy', trigger: 'after dinner', domains: ['consistency', 'strength'] },
  { title: 'Complete a 5-minute movement snack indoors', category: 'Health & Fitness', difficulty: 'easy', trigger: 'midday break', domains: ['consistency'] },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function detectDomainsFromGoal(
  customGoalText: string,
  fallbackGoal: FitnessGoal
): Array<DailyHabitTemplate['domains'][number]> {
  const lower = customGoalText.toLowerCase();
  const matched = new Set<DailyHabitTemplate['domains'][number]>();

  if (/(run|5k|10k|marathon|jog|sprint|cardio|stamina|endurance|pace|mile|swim|bike|cycle)/i.test(lower)) {
    matched.add('running');
  }
  if (/(pull[- ]?up|push[- ]?up|muscle|strength|bench|squat|deadlift|lift|strong|bulk|arm|back|chest|shoulder|pr|pb|hypertrophy)/i.test(lower)) {
    matched.add('strength');
  }
  if (/(lose|fat|weight|lean|cut|slim|shred|belly|calorie|tone|kg|lb)/i.test(lower)) {
    matched.add('fat_loss');
  }
  if (/(flex|mobil|stretch|posture|split|pain|stiff|hip|spine|joint|yoga|recover)/i.test(lower)) {
    matched.add('mobility');
  }
  if (/(sleep|energy|rest|tired|stress|calm|bed|wake|morning)/i.test(lower)) {
    matched.add('sleep');
  }
  if (/(core|abs|plank|waist|six[- ]?pack|balance)/i.test(lower)) {
    matched.add('core');
  }
  if (/(consisten|habit|routine|every ?day|daily|discipline|health|fit)/i.test(lower)) {
    matched.add('consistency');
  }

  if (matched.size === 0) {
    const goalMap: Record<FitnessGoal, DailyHabitTemplate['domains'][number]> = {
      build_strength: 'strength',
      lose_fat: 'fat_loss',
      improve_endurance: 'running',
      mobility_recovery: 'mobility',
      stay_consistent: 'consistency',
    };
    matched.add(goalMap[fallbackGoal]);
  }

  matched.add('universal');
  return Array.from(matched);
}

function buildPastDates(daysBackList: number[], referenceDate: Date): string[] {
  const todayKey = toLocalDateKey(referenceDate);
  return daysBackList.map((d) => addDaysToLocalDateKey(todayKey, -d));
}

function mergeWithArchived(activeHabits: Habit[], archivedHabits: Habit[] = []): Habit[] {
  return [...activeHabits, ...archivedHabits];
}

export const habitService: HabitServiceContract = {
  generateOnboardingHabits(profile) {
    return habitService.generateDailyHabitsForGoal({
      profile,
      dateKey: toLocalDateKey(),
      rotationIndex: 0,
      previousHabitTitles: [],
    });
  },

  /**
   * Generates a fresh daily set of 5 trigger-anchored habits tailored to the user's
   * typed goal (`customGoalText`), rotation day/index, and injury limits.
   * Ensures rotated habits differ from the previous day's titles.
   */
  generateDailyHabitsForGoal({
    profile,
    dateKey = toLocalDateKey(),
    rotationIndex = 0,
    previousHabitTitles = [],
  }) {
    const nowIso = new Date().toISOString();
    const targetDomains = detectDomainsFromGoal(profile.customGoalText || '', profile.goal);
    const limitsLower = (profile.injuriesOrLimits || '').toLowerCase();
    const prevSet = new Set(previousHabitTitles.map((t) => t.trim().toLowerCase()));

    // Filter out unsafe habits matching user-reported limits
    const safePool = DAILY_HABIT_POOL.filter((item) => {
      if (!item.avoidLimits || !limitsLower || limitsLower === 'none') return true;
      return !item.avoidLimits.some((lim) => limitsLower.includes(lim));
    });

    // Prioritize habits aligned with the user's typed goal domains
    const primaryDomainMatches = safePool.filter((item) =>
      item.domains.some((d) => d !== 'universal' && targetDomains.includes(d))
    );
    const fallbackMatches = safePool.filter(
      (item) => !primaryDomainMatches.includes(item)
    );

    const seed = hashString(`${dateKey}|${rotationIndex}|${profile.customGoalText}|${profile.goal}`);

    const deterministicSort = (arr: DailyHabitTemplate[], salt: number) =>
      [...arr]
        .map((item, idx) => ({
          item,
          score: hashString(`${seed}|${salt}|${idx}|${item.title}`),
          isRepeat: prevSet.has(item.title.trim().toLowerCase()),
        }))
        .sort((a, b) => {
          if (a.isRepeat !== b.isRepeat) return a.isRepeat ? 1 : -1;
          return a.score - b.score;
        })
        .map((entry) => entry.item);

    const rankedPrimary = deterministicSort(primaryDomainMatches, 1);
    const rankedFallback = deterministicSort(fallbackMatches, 2);
    const combined = [...rankedPrimary, ...rankedFallback];

    const selected: DailyHabitTemplate[] = [];
    const usedTriggers = new Set<string>();
    const usedTitles = new Set<string>();

    // Pass 1: maximize trigger diversity across the day (morning, lunch, workout, night)
    for (const candidate of combined) {
      if (selected.length >= 5) break;
      const titleKey = candidate.title.toLowerCase();
      if (usedTitles.has(titleKey)) continue;
      if (usedTriggers.has(candidate.trigger)) continue;
      if (profile.experience === 'beginner' && candidate.difficulty === 'hard' && selected.length < 4) {
        continue;
      }
      selected.push(candidate);
      usedTitles.add(titleKey);
      usedTriggers.add(candidate.trigger);
    }

    // Pass 2: fill up to 5 if strict trigger diversity ran short
    for (const candidate of combined) {
      if (selected.length >= 5) break;
      const titleKey = candidate.title.toLowerCase();
      if (usedTitles.has(titleKey)) continue;
      selected.push(candidate);
      usedTitles.add(titleKey);
    }

    return selected.map((item, idx) => ({
      id: `hab_atlas_${dateKey}_${rotationIndex}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      title: item.title,
      category: item.category,
      difficulty: item.difficulty,
      trigger: item.trigger,
      source: 'atlas' as const,
      accepted: true,
      completedDates: [],
      createdAt: nowIso,
      isDailyRotated: true,
      rotationDateKey: dateKey,
    }));
  },

  shouldRotateDailyHabits(lastRotationDate, todayKey = toLocalDateKey()) {
    if (!lastRotationDate) return true;
    return lastRotationDate !== todayKey;
  },

  createSampleHabits(referenceDate = new Date()) {
    const nowIso = referenceDate.toISOString();
    const todayKey = toLocalDateKey(referenceDate);
    const streakDays = Array.from({ length: 15 }, (_, idx) => idx + 1);
    const mostlyCompleted = streakDays.filter((d) => d !== 6 && d !== 12);

    return [
      {
        id: 'hab_hydrate',
        title: 'Drink 500 ml water + pinch of salt',
        category: 'Nutrition',
        difficulty: 'easy',
        trigger: 'upon waking',
        source: 'atlas',
        accepted: true,
        completedDates: buildPastDates(streakDays, referenceDate),
        createdAt: nowIso,
        isDailyRotated: true,
        rotationDateKey: todayKey,
      },
      {
        id: 'hab_protein',
        title: '35g protein anchor meal',
        category: 'Nutrition',
        difficulty: 'medium',
        trigger: 'after breakfast',
        source: 'atlas',
        accepted: true,
        completedDates: buildPastDates(mostlyCompleted, referenceDate),
        createdAt: nowIso,
        isDailyRotated: true,
        rotationDateKey: todayKey,
      },
      {
        id: 'hab_deadhang',
        title: '2 × 30s active dead hang for grip & shoulders',
        category: 'Health & Fitness',
        difficulty: 'easy',
        trigger: 'midday break',
        source: 'atlas',
        accepted: true,
        completedDates: buildPastDates(streakDays.filter((d) => d !== 9), referenceDate),
        createdAt: nowIso,
        isDailyRotated: true,
        rotationDateKey: todayKey,
      },
      {
        id: 'hab_walk',
        title: '20-minute brisk daylight walk',
        category: 'Health & Fitness',
        difficulty: 'medium',
        trigger: 'after lunch',
        source: 'atlas',
        accepted: true,
        completedDates: buildPastDates(mostlyCompleted, referenceDate),
        createdAt: nowIso,
        isDailyRotated: true,
        rotationDateKey: todayKey,
      },
      {
        id: 'hab_sleep',
        title: 'Phone outside bedroom before sleep',
        category: 'Sleep & Recovery',
        difficulty: 'hard',
        trigger: 'before bed',
        source: 'custom',
        accepted: true,
        completedDates: buildPastDates(streakDays.filter((d) => d !== 4 && d !== 11), referenceDate),
        createdAt: nowIso,
      },
    ];
  },

  calculateCurrentStreak(habits, referenceDate = new Date(), archivedHabits = []) {
    const allHabits = mergeWithArchived(habits, archivedHabits).filter((h) => h.accepted);
    if (allHabits.length === 0) return 0;

    const allCompletedDates = new Set<string>();
    for (const h of allHabits) {
      for (const dateKey of h.completedDates) {
        allCompletedDates.add(dateKey);
      }
    }

    const todayKey = toLocalDateKey(referenceDate);
    const yesterdayKey = addDaysToLocalDateKey(todayKey, -1);

    let cursor: string;
    if (allCompletedDates.has(todayKey)) {
      cursor = todayKey;
    } else if (allCompletedDates.has(yesterdayKey)) {
      cursor = yesterdayKey;
    } else {
      return 0;
    }

    let streak = 0;
    while (allCompletedDates.has(cursor)) {
      streak += 1;
      cursor = addDaysToLocalDateKey(cursor, -1);
    }
    return streak;
  },

  calculateSuccessRate(habits, daysWindow = 14, referenceDate = new Date(), archivedHabits = []) {
    const active = habits.filter((h) => h.accepted);
    const all = mergeWithArchived(habits, archivedHabits).filter((h) => h.accepted);
    if (active.length === 0 && all.length === 0) return 0;

    const todayKey = toLocalDateKey(referenceDate);
    const expectedPerDay = Math.max(1, active.length || 5);
    let completedSlots = 0;
    const totalSlots = expectedPerDay * daysWindow;

    for (let offset = 1; offset <= daysWindow; offset++) {
      const dayKey = addDaysToLocalDateKey(todayKey, -offset);
      let dayHits = 0;
      for (const h of all) {
        if (h.completedDates.includes(dayKey)) {
          dayHits += 1;
        }
      }
      completedSlots += Math.min(expectedPerDay, dayHits);
    }

    return Math.min(100, Math.round((completedSlots / totalSlots) * 100));
  },

  getLastNDaysCompletions(habits, days = 7, referenceDate = new Date(), archivedHabits = []) {
    const active = habits.filter((h) => h.accepted);
    const all = mergeWithArchived(habits, archivedHabits).filter((h) => h.accepted);
    const todayKey = toLocalDateKey(referenceDate);
    const result: Array<{ dateKey: string; label: string; completedCount: number; totalCount: number }> = [];

    for (let i = days - 1; i >= 0; i--) {
      const dateKey = addDaysToLocalDateKey(todayKey, -i);
      const [y, m, d] = dateKey.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const label = dt.toLocaleDateString('en-US', { weekday: 'short' });
      const completedCount = all.filter((h) => h.completedDates.includes(dateKey)).length;
      result.push({
        dateKey,
        label,
        completedCount,
        totalCount: Math.max(active.length, completedCount),
      });
    }

    return result;
  },

  getTopCategory(habits, archivedHabits = []) {
    const counts = new Map<HabitCategory, number>();
    for (const h of mergeWithArchived(habits, archivedHabits)) {
      if (!h.accepted) continue;
      counts.set(h.category, (counts.get(h.category) ?? 0) + h.completedDates.length);
    }

    let topCat: HabitCategory = 'Health & Fitness';
    let topCount = -1;
    for (const [cat, count] of counts.entries()) {
      if (count > topCount) {
        topCat = cat;
        topCount = count;
      }
    }

    return {
      category: topCat,
      completionCount: Math.max(0, topCount),
    };
  },
};

export function createHabitItem(input: {
  title: string;
  category: HabitCategory;
  difficulty: HabitDifficulty;
  trigger: string;
  source?: 'atlas' | 'custom';
}): Habit {
  return {
    id: `hab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: input.title.trim(),
    category: input.category,
    difficulty: input.difficulty,
    trigger: input.trigger.trim() || 'after breakfast',
    source: input.source ?? 'custom',
    accepted: true,
    completedDates: [],
    createdAt: new Date().toISOString(),
  };
}

export const WEEKLY_REPORT_REQUIRED_DAYS = 7;

export function getWeeklyReportUnlockStatus(streakDays: number): {
  unlocked: boolean;
  currentDays: number;
  requiredDays: number;
  daysRemaining: number;
  progressRatio: number;
} {
  const safeDays = Math.max(0, Math.floor(streakDays));
  const unlocked = safeDays >= WEEKLY_REPORT_REQUIRED_DAYS;
  return {
    unlocked,
    currentDays: Math.min(safeDays, WEEKLY_REPORT_REQUIRED_DAYS),
    requiredDays: WEEKLY_REPORT_REQUIRED_DAYS,
    daysRemaining: Math.max(0, WEEKLY_REPORT_REQUIRED_DAYS - safeDays),
    progressRatio: Math.min(1, safeDays / WEEKLY_REPORT_REQUIRED_DAYS),
  };
}

export function formatGoalLabel(goal: FitnessGoal): string {
  const labels: Record<FitnessGoal, string> = {
    build_strength: 'Build Strength',
    lose_fat: 'Fat Loss & Conditioning',
    improve_endurance: 'Endurance & Stamina',
    mobility_recovery: 'Mobility & Joint Health',
    stay_consistent: 'Daily Consistency',
  };
  return labels[goal];
}

export function formatExperienceLabel(level: ExperienceLevel): string {
  const labels: Record<ExperienceLevel, string> = {
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
  };
  return labels[level];
}
