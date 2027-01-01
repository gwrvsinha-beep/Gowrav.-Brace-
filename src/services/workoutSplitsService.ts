import { SPLITS_PART_1 } from '../data/splitsPart1';
import { SPLITS_PART_2 } from '../data/splitsPart2';
import type { UserProfile, WorkoutSessionLog } from '../types';
import type {
  CatalogItem,
  SplitDay,
  SplitEquipment,
  SplitExercise,
  SplitGoal,
  SplitLevel,
  TrainingRule,
  WorkoutSplit,
} from '../types/workoutSplits';
import { toLocalDateKey } from '../utils/xp';

export const ALL_WORKOUT_SPLITS: WorkoutSplit[] = [...SPLITS_PART_1, ...SPLITS_PART_2];

export const ALL_CATALOG_ITEMS: CatalogItem[] = [...ALL_WORKOUT_SPLITS];

export const TRAINING_RULES: TrainingRule[] = [
  {
    id: 'freq',
    title: 'Frequency',
    metric: '≥ 2× / week',
    summary: 'Train each major muscle group at least twice per week for steady growth and strength.',
  },
  {
    id: 'strength',
    title: 'Strength',
    metric: '~80% 1RM · 2–3 sets',
    summary: 'Lift heavy with crisp technique and 2–3 minutes rest to build maximal force.',
  },
  {
    id: 'hypertrophy',
    title: 'Muscle Gain',
    metric: '~10 sets / muscle / wk',
    summary: 'Split weekly volume across multiple sessions stopping 1–2 reps shy of failure.',
  },
  {
    id: 'power',
    title: 'Power',
    metric: '30–70% 1RM · Fast',
    summary: 'Move lighter loads explosively with full rest so every rep stays snappy.',
  },
  {
    id: 'beginners',
    title: 'Beginners',
    metric: 'Form First',
    summary: 'Start lighter, control every rep, and own clean mechanics before adding load.',
  },
];

export const GOAL_FILTERS: Array<'All' | SplitGoal> = [
  'All',
  'Strength',
  'Muscle Gain',
  'Power',
  'Fat Loss & Conditioning',
  'Athletic Performance',
  'Hybrid',
];

export const LEVEL_FILTERS: Array<'All' | SplitLevel> = [
  'All',
  'Beginner',
  'Intermediate',
  'Advanced',
  'All Levels',
];

export const DAYS_FILTERS: Array<{ label: string; value: number | 'All' }> = [
  { label: 'All', value: 'All' },
  { label: '3 Days', value: 3 },
  { label: '4 Days', value: 4 },
  { label: '5 Days', value: 5 },
  { label: '6 Days', value: 6 },
];

export const EQUIPMENT_FILTERS: Array<'All' | SplitEquipment> = [
  'All',
  'Full Gym',
  'Barbell & Rack',
  'Dumbbells',
  'Bodyweight',
  'Minimal Equipment',
  'Field / Track',
  'Pool + Gym',
];

export interface CatalogFilterOptions {
  query?: string;
  goal?: 'All' | SplitGoal;
  level?: 'All' | SplitLevel;
  days?: 'All' | number;
  equipment?: 'All' | SplitEquipment;
  favoritesOnly?: boolean;
  favoriteIds?: string[];
}

export function filterCatalogItems(
  items: CatalogItem[],
  options: CatalogFilterOptions
): CatalogItem[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const favSet = new Set(options.favoriteIds ?? []);

  return items.filter((item) => {
    if (options.favoritesOnly && !favSet.has(item.id)) return false;

    if (options.goal && options.goal !== 'All' && item.goal !== options.goal) {
      return false;
    }

    if (options.level && options.level !== 'All') {
      if (options.level === 'All Levels') {
        if (item.level !== 'All Levels') return false;
      } else if (item.level !== options.level && item.level !== 'All Levels') {
        return false;
      }
    }

    if (options.days !== undefined && options.days !== 'All') {
      const matchesPrimary = item.daysPerWeek === options.days;
      const matchesOption =
        item.kind === 'split' &&
        Array.isArray(item.scheduleOptions) &&
        item.scheduleOptions.some((opt) => opt.daysPerWeek === options.days);
      if (!matchesPrimary && !matchesOption) {
        return false;
      }
    }

    if (
      options.equipment &&
      options.equipment !== 'All' &&
      !item.equipment.includes(options.equipment)
    ) {
      return false;
    }

    if (q) {
      const searchableParts: string[] = [
        item.name,
        item.subtitle,
        item.goal,
        item.level,
        item.equipment.join(' '),
      ];

      if (item.kind === 'split') {
        for (const day of item.days) {
          searchableParts.push(day.title, day.focus);
          for (const ex of day.exercises) {
            searchableParts.push(ex.name, ex.musclesWorked, ex.equipment);
          }
        }
      } else {
        for (const phase of Object.values(item.phases)) {
          searchableParts.push(phase.label, phase.objective);
          for (const day of phase.days) {
            for (const ex of day.exercises) {
              searchableParts.push(ex.name, ex.musclesWorked, ex.equipment);
            }
          }
        }
      }

      const haystack = searchableParts.join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function getCatalogItemById(id: string | null | undefined): CatalogItem | undefined {
  if (!id) return undefined;
  return ALL_CATALOG_ITEMS.find((item) => item.id === id);
}

export function getRecommendedSplit(profile: UserProfile): WorkoutSplit {
  const hasOnlyBodyweight =
    profile.equipment.length === 1 && profile.equipment[0] === 'bodyweight';

  if (hasOnlyBodyweight) {
    return (
      ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_home_no_equip') ?? ALL_WORKOUT_SPLITS[0]
    );
  }

  if (profile.experience === 'beginner') {
    if (profile.daysPerWeek <= 3) {
      return ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_full_body') ?? ALL_WORKOUT_SPLITS[0];
    }
    return ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_upper_lower') ?? ALL_WORKOUT_SPLITS[0];
  }

  if (profile.goal === 'improve_endurance') {
    return ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_hybrid') ?? ALL_WORKOUT_SPLITS[0];
  }

  if (profile.goal === 'lose_fat') {
    return ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_hiit_circuit') ?? ALL_WORKOUT_SPLITS[0];
  }

  if (profile.goal === 'build_strength') {
    if (profile.daysPerWeek >= 5) {
      return ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_ppl_ul') ?? ALL_WORKOUT_SPLITS[0];
    }
    return ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_phul') ?? ALL_WORKOUT_SPLITS[0];
  }

  if (profile.daysPerWeek >= 6) {
    return ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_ppl') ?? ALL_WORKOUT_SPLITS[0];
  }

  return ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_upper_lower') ?? ALL_WORKOUT_SPLITS[0];
}

export function createSampleSplitSessions(now: Date = new Date()): WorkoutSessionLog[] {
  const twoDaysAgo = new Date(now.getTime() - 2 * 86400_000);
  const fiveDaysAgo = new Date(now.getTime() - 5 * 86400_000);

  return [
    {
      id: 'sess_seed_1',
      workoutId: 'split_upper_lower',
      workoutTitle: 'Upper/Lower · Upper A — Strength',
      category: 'Strength',
      dateKey: toLocalDateKey(twoDaysAgo),
      completedAt: twoDaysAgo.toISOString(),
      durationMinutes: 55,
      totalVolumeKg: 1420,
      peakRpe: 8,
      exercises: [],
      baseXpAwarded: 100,
      powerMilestoneXpAwarded: 0,
      powerMilestones: [],
    },
    {
      id: 'sess_seed_2',
      workoutId: 'split_upper_lower',
      workoutTitle: 'Upper/Lower · Lower A — Quad Focus',
      category: 'Strength',
      dateKey: toLocalDateKey(fiveDaysAgo),
      completedAt: fiveDaysAgo.toISOString(),
      durationMinutes: 50,
      totalVolumeKg: 1180,
      peakRpe: 7.5,
      exercises: [],
      baseXpAwarded: 50,
      powerMilestoneXpAwarded: 0,
      powerMilestones: [],
    },
  ];
}

export function getSplitCatalogItemById(id: string | null | undefined): WorkoutSplit | undefined {
  if (!id) return undefined;
  return ALL_WORKOUT_SPLITS.find((item) => item.id === id);
}

export interface LibraryExercise extends SplitExercise {
  primaryMuscle: string;
  sourceSplitId: string;
  sourceSplitName: string;
  dayTitle: string;
}

export function getPrimaryMuscle(musclesWorked: string): string {
  const first = musclesWorked.split(/[,/·]/)[0]?.trim() ?? 'Full Body';
  const lower = first.toLowerCase();
  if (lower.includes('chest') || lower.includes('pec')) return 'Chest';
  if (lower.includes('lat') || lower.includes('back') || lower.includes('trap') || lower.includes('rhomboid')) return 'Back';
  if (lower.includes('delt') || lower.includes('shoulder') || lower.includes('rotator')) return 'Shoulders';
  if (lower.includes('quad')) return 'Quads';
  if (lower.includes('hamstring') || lower.includes('posterior')) return 'Hamstrings';
  if (lower.includes('glute')) return 'Glutes';
  if (lower.includes('bicep') || lower.includes('brachial') || lower.includes('forearm')) return 'Biceps';
  if (lower.includes('tricep')) return 'Triceps';
  if (lower.includes('calv') || lower.includes('calf')) return 'Calves';
  if (lower.includes('core') || lower.includes('abs') || lower.includes('oblique')) return 'Core';
  if (lower.includes('full body') || lower.includes('cardio') || lower.includes('conditioning')) return 'Full Body';
  return first;
}

export function parseSetCount(setsStr: string): number {
  const nums = setsStr.match(/\d+/g)?.map(Number) ?? [];
  if (nums.length === 0) return 3;
  const val = nums[nums.length - 1];
  return Math.max(1, Math.min(8, val));
}

export function parseRestSeconds(restStr: string): number {
  const lower = restStr.toLowerCase();
  const nums = lower.match(/\d+/g)?.map(Number) ?? [];
  if (nums.length === 0) return 90;
  if (lower.includes('min')) {
    return Math.max(30, Math.min(300, nums[0] * 60));
  }
  return Math.max(15, Math.min(300, nums[nums.length - 1]));
}

export function parseDefaultReps(repsStr: string): string {
  const rangeMatch = repsStr.match(/(\d+)\s*[–-]\s*(\d+)/);
  if (rangeMatch) {
    return String(Math.round((Number(rangeMatch[1]) + Number(rangeMatch[2])) / 2));
  }
  const singleMatch = repsStr.match(/\d+/);
  return singleMatch ? singleMatch[0] : '10';
}

function buildLibraryExercises(splits: WorkoutSplit[]): LibraryExercise[] {
  const seenNames = new Set<string>();
  const result: LibraryExercise[] = [];

  for (const split of splits) {
    const dayCollections = split.scheduleOptions?.length
      ? split.scheduleOptions.flatMap((opt) => opt.days)
      : split.days;

    for (const day of dayCollections) {
      for (const ex of day.exercises) {
        const key = ex.name.trim().toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.add(key);
        result.push({
          ...ex,
          primaryMuscle: getPrimaryMuscle(ex.musclesWorked),
          sourceSplitId: split.id,
          sourceSplitName: split.name,
          dayTitle: day.title,
        });
      }
    }
  }

  return result;
}

export const ALL_LIBRARY_EXERCISES: LibraryExercise[] = buildLibraryExercises(ALL_WORKOUT_SPLITS);

export const LIBRARY_MUSCLE_FILTERS: string[] = [
  'All',
  'Chest',
  'Back',
  'Shoulders',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Biceps',
  'Triceps',
  'Calves',
  'Core',
];

export function filterLibraryExercises(
  exercises: LibraryExercise[],
  query: string,
  muscle: string
): LibraryExercise[] {
  const q = query.trim().toLowerCase();
  return exercises.filter((ex) => {
    if (muscle && muscle !== 'All') {
      const matchesPrimary = ex.primaryMuscle.toLowerCase() === muscle.toLowerCase();
      const matchesText = ex.musclesWorked.toLowerCase().includes(muscle.toLowerCase());
      if (!matchesPrimary && !matchesText) return false;
    }
    if (!q) return true;
    const haystack = `${ex.name} ${ex.musclesWorked} ${ex.equipment} ${ex.sourceSplitName}`.toLowerCase();
    return haystack.includes(q);
  });
}

export function getSwapAlternatives(
  exercise: { name: string; musclesWorked: string },
  limit = 10
): LibraryExercise[] {
  const currentKey = exercise.name.trim().toLowerCase();
  const targetPrimary = getPrimaryMuscle(exercise.musclesWorked).toLowerCase();
  const tokens = exercise.musclesWorked
    .toLowerCase()
    .split(/[,/·\s]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 4);

  const scored: Array<{ item: LibraryExercise; score: number }> = [];
  for (const candidate of ALL_LIBRARY_EXERCISES) {
    if (candidate.name.trim().toLowerCase() === currentKey) continue;
    let score = 0;
    if (candidate.primaryMuscle.toLowerCase() === targetPrimary) score += 10;
    const candText = candidate.musclesWorked.toLowerCase();
    for (const token of tokens) {
      if (candText.includes(token)) score += 2;
    }
    if (score > 0) {
      scored.push({ item: candidate, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  return scored.slice(0, limit).map((s) => s.item);
}

export function getSplitById(id: string | null | undefined): WorkoutSplit | undefined {
  if (!id) return undefined;
  return ALL_WORKOUT_SPLITS.find((s) => s.id === id);
}

export function getTodayWorkoutForSplit(split: WorkoutSplit, date: Date = new Date()): SplitDay {
  const days = split.days;
  if (!days || days.length === 0) {
    throw new Error(`Split ${split.name} has no workout days`);
  }
  // Map JS weekday (0=Sun..6=Sat) into schedule order (0=Mon..6=Sun)
  const monIndex = (date.getDay() + 6) % 7;
  const slot = split.weeklySchedule[monIndex];
  if (slot && !slot.isRest) {
    const slotLower = slot.session.toLowerCase();
    const matched = days.find((d) => {
      const titleLower = d.title.toLowerCase();
      return titleLower.includes(slotLower) || slotLower.includes(titleLower.split('—')[0].trim());
    });
    if (matched) return matched;
  }
  return days[monIndex % days.length];
}

export interface SplitDayGroup {
  daysPerWeek: number;
  label: string;
  splits: WorkoutSplit[];
}

export function groupSplitsByDays(splits: WorkoutSplit[]): SplitDayGroup[] {
  const order = [3, 4, 5, 6];
  const groups = new Map<number, WorkoutSplit[]>();

  for (const split of splits) {
    const list = groups.get(split.daysPerWeek) ?? [];
    list.push(split);
    groups.set(split.daysPerWeek, list);
  }

  const orderedKeys = Array.from(groups.keys()).sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    return a - b;
  });

  return orderedKeys.map((daysPerWeek) => ({
    daysPerWeek,
    label: `${daysPerWeek} days / week`,
    splits: groups.get(daysPerWeek) ?? [],
  }));
}
