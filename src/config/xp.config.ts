import type { HabitDifficulty, LevelDefinition } from '../types';

export const XP_CONFIG = {
  habits: {
    easy: 10,
    medium: 20,
    hard: 30,
  } satisfies Record<HabitDifficulty, number>,
  workouts: {
    shortUnder20Min: 50,
    medium20To45Min: 100,
    longOver45Min: 150,
    shortThresholdMinutes: 20,
    longThresholdMinutes: 45,
  },
  bonuses: {
    allDailyHabits: 25,
    streak7Days: 50,
    streak15Days: 100,
    streak30Days: 250,
    weeklyGoalCompleted: 100,
    powerMilestoneRpePb: 35,
    powerMilestoneVolumePb: 50,
  },
  antiCheat: {
    maxHabitAwardsPerHabitPerDay: 1,
    maxWorkoutAwardsPerDay: 2,
    minWorkoutDurationMinutes: 5,
    minRpeForMilestone: 6,
    minVolumeKgForMilestone: 20,
  },
  levelCurve: {
    initialGap: 500,
    alternatingIncrements: [70, 45] as const,
  },
} as const;

const LEVEL_METADATA: Array<Omit<LevelDefinition, 'minXp'>> = [
  {
    level: 1,
    id: 'recruit',
    name: 'Recruit',
    badgePath: '/assets/badges/recruit.png',
    description: 'Bronze helmet, calm focus. Every rep builds the base.',
  },
  {
    level: 2,
    id: 'guardian',
    name: 'Guardian',
    badgePath: '/assets/badges/guardian.png',
    description: 'Jade-teal horned mask. Consistency becomes second nature.',
  },
  {
    level: 3,
    id: 'sentinel',
    name: 'Sentinel',
    badgePath: '/assets/badges/sentinel.png',
    description: 'Steel-blue knight visor. Disciplined under pressure.',
  },
  {
    level: 4,
    id: 'reaper',
    name: 'Reaper',
    badgePath: '/assets/badges/reaper.png',
    description: 'Golden skull helm. Relentless output, zero wasted motion.',
  },
  {
    level: 5,
    id: 'warlord',
    name: 'Warlord',
    badgePath: '/assets/badges/warlord.png',
    description: 'Crimson armor with gold trim. Commanding strength and pace.',
  },
  {
    level: 6,
    id: 'champion',
    name: 'Champion',
    badgePath: '/assets/badges/champion.png',
    description: 'Gold horned helm. Mastery across training and recovery.',
  },
  {
    level: 7,
    id: 'immortal',
    name: 'Immortal',
    badgePath: '/assets/badges/immortal.png',
    description: 'Silver mask and gold crown. Peak tier achieved.',
  },
];

/**
 * Computes the level curve from config:
 * First gap = 500 XP, then each next gap grows alternately by +70, then +45.
 * Produces minXp: 0, 500, 1070, 1685, 2370, 3100, 3900.
 */
export function buildLevelCurve(): LevelDefinition[] {
  const levels: LevelDefinition[] = [];
  let cumulativeXp = 0;
  let currentGap = XP_CONFIG.levelCurve.initialGap;

  for (let i = 0; i < LEVEL_METADATA.length; i++) {
    const meta = LEVEL_METADATA[i];
    levels.push({
      ...meta,
      minXp: cumulativeXp,
    });

    if (i < LEVEL_METADATA.length - 1) {
      cumulativeXp += currentGap;
      const increment =
        XP_CONFIG.levelCurve.alternatingIncrements[
          i % XP_CONFIG.levelCurve.alternatingIncrements.length
        ];
      currentGap += increment;
    }
  }

  return levels;
}

export const LEVELS: LevelDefinition[] = buildLevelCurve();
