import { LEVELS, XP_CONFIG } from '../config/xp.config';
import type {
  HabitDifficulty,
  LevelDefinition,
  LoggedExercise,
  PersonalBests,
  PowerMilestoneHit,
  XpEvent,
  XpEventType,
} from '../types';

export interface LevelProgressInfo {
  currentLevel: LevelDefinition;
  nextLevel: LevelDefinition | null;
  totalXp: number;
  xpIntoCurrentLevel: number;
  xpSpanForCurrentLevel: number;
  progressRatio: number;
  isMaxLevel: boolean;
}

export interface LevelUpCheckResult {
  leveledUp: boolean;
  previousLevel: LevelDefinition;
  newLevel: LevelDefinition;
  levelsCrossed: LevelDefinition[];
}

export interface PowerMilestoneEvaluation {
  milestones: PowerMilestoneHit[];
  totalBonusXp: number;
  updatedBests: PersonalBests;
}

/**
 * Formats a Date into YYYY-MM-DD using the device's local timezone.
 */
export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the local date key offset by deltaDays (e.g. -1 for yesterday).
 */
export function addDaysToLocalDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

/**
 * Returns the LevelDefinition for any non-negative total XP amount.
 */
export function getLevelForXp(totalXp: number): LevelDefinition {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let matched = LEVELS[0];
  for (const level of LEVELS) {
    if (safeXp >= level.minXp) {
      matched = level;
    } else {
      break;
    }
  }
  return matched;
}

/**
 * Computes progress bar ratio = (total_xp - current.min_xp) / (next.min_xp - current.min_xp).
 * Returns 1 when at MAX LEVEL.
 */
export function getLevelProgress(totalXp: number): LevelProgressInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  const currentLevel = getLevelForXp(safeXp);
  const nextIndex = LEVELS.findIndex((lvl) => lvl.level === currentLevel.level) + 1;
  const nextLevel = nextIndex < LEVELS.length ? LEVELS[nextIndex] : null;

  if (!nextLevel) {
    return {
      currentLevel,
      nextLevel: null,
      totalXp: safeXp,
      xpIntoCurrentLevel: safeXp - currentLevel.minXp,
      xpSpanForCurrentLevel: 0,
      progressRatio: 1,
      isMaxLevel: true,
    };
  }

  const span = nextLevel.minXp - currentLevel.minXp;
  const into = safeXp - currentLevel.minXp;
  const ratio = Math.min(1, Math.max(0, into / span));

  return {
    currentLevel,
    nextLevel,
    totalXp: safeXp,
    xpIntoCurrentLevel: into,
    xpSpanForCurrentLevel: span,
    progressRatio: ratio,
    isMaxLevel: false,
  };
}

/**
 * Checks whether an XP gain crosses one or more levels.
 * Always returns the highest level reached in `newLevel`.
 */
export function checkLevelUp(previousXp: number, newXp: number): LevelUpCheckResult {
  const previousLevel = getLevelForXp(previousXp);
  const newLevel = getLevelForXp(newXp);
  const levelsCrossed = LEVELS.filter(
    (lvl) => lvl.level > previousLevel.level && lvl.level <= newLevel.level
  );

  return {
    leveledUp: newLevel.level > previousLevel.level,
    previousLevel,
    newLevel,
    levelsCrossed,
  };
}

export function getHabitXp(difficulty: HabitDifficulty): number {
  return XP_CONFIG.habits[difficulty];
}

export function getWorkoutBaseXp(durationMinutes: number): number {
  if (durationMinutes < XP_CONFIG.antiCheat.minWorkoutDurationMinutes) {
    return 0;
  }
  if (durationMinutes < XP_CONFIG.workouts.shortThresholdMinutes) {
    return XP_CONFIG.workouts.shortUnder20Min;
  }
  if (durationMinutes <= XP_CONFIG.workouts.longThresholdMinutes) {
    return XP_CONFIG.workouts.medium20To45Min;
  }
  return XP_CONFIG.workouts.longOver45Min;
}

export function getStreakMilestoneBonus(streakDays: number): number {
  if (streakDays === 7) return XP_CONFIG.bonuses.streak7Days;
  if (streakDays === 15) return XP_CONFIG.bonuses.streak15Days;
  if (streakDays === 30) return XP_CONFIG.bonuses.streak30Days;
  return 0;
}

/**
 * Anti-cheat validation: each habit awards XP at most once per local calendar day.
 */
export function canAwardHabitXp(
  habitId: string,
  dateKey: string,
  xpEvents: XpEvent[]
): boolean {
  const countToday = xpEvents.filter(
    (ev) => ev.type === 'habit' && ev.referenceId === habitId && ev.dateKey === dateKey
  ).length;
  return countToday < XP_CONFIG.antiCheat.maxHabitAwardsPerHabitPerDay;
}

/**
 * Anti-cheat validation: workouts award XP up to 2 sessions per local day,
 * and require a minimum duration (>= 5 minutes).
 */
export function canAwardWorkoutXp(
  durationMinutes: number,
  dateKey: string,
  xpEvents: XpEvent[]
): { allowed: boolean; reason?: string } {
  if (durationMinutes < XP_CONFIG.antiCheat.minWorkoutDurationMinutes) {
    return {
      allowed: false,
      reason: `Workout must be at least ${XP_CONFIG.antiCheat.minWorkoutDurationMinutes} minutes to earn XP.`,
    };
  }
  const sessionsToday = xpEvents.filter(
    (ev) => ev.type === 'workout' && ev.dateKey === dateKey
  ).length;

  if (sessionsToday >= XP_CONFIG.antiCheat.maxWorkoutAwardsPerDay) {
    return {
      allowed: false,
      reason: `Daily cap of ${XP_CONFIG.antiCheat.maxWorkoutAwardsPerDay} XP-earning workouts reached.`,
    };
  }

  return { allowed: true };
}

/**
 * Evaluates a completed Workout Session against persisted Personal Bests
 * for RPE (Rate of Perceived Exertion) and Volume (kg).
 * Hitting a new personal best triggers an extra 'Power Milestone' XP bonus.
 */
export function evaluatePowerMilestones(
  exercises: LoggedExercise[],
  currentBests: PersonalBests
): PowerMilestoneEvaluation {
  const milestones: PowerMilestoneHit[] = [];
  const nextBests: PersonalBests = {
    maxSessionVolumeKg: currentBests.maxSessionVolumeKg,
    maxSessionRpe: currentBests.maxSessionRpe,
    exerciseMaxVolumeKg: { ...currentBests.exerciseMaxVolumeKg },
    exerciseMaxRpe: { ...currentBests.exerciseMaxRpe },
  };

  let sessionTotalVolume = 0;
  let sessionPeakRpe = 0;

  for (const ex of exercises) {
    sessionTotalVolume += ex.totalVolumeKg;
    if (ex.peakRpe > sessionPeakRpe) {
      sessionPeakRpe = ex.peakRpe;
    }

    const prevExVol = currentBests.exerciseMaxVolumeKg[ex.exerciseId] ?? 0;
    if (
      ex.totalVolumeKg >= XP_CONFIG.antiCheat.minVolumeKgForMilestone &&
      ex.totalVolumeKg > prevExVol
    ) {
      nextBests.exerciseMaxVolumeKg[ex.exerciseId] = ex.totalVolumeKg;
    }

    const prevExRpe = currentBests.exerciseMaxRpe[ex.exerciseId] ?? 0;
    if (ex.peakRpe >= XP_CONFIG.antiCheat.minRpeForMilestone && ex.peakRpe > prevExRpe) {
      nextBests.exerciseMaxRpe[ex.exerciseId] = ex.peakRpe;
    }
  }

  // Session-wide Volume Power Milestone
  if (
    sessionTotalVolume >= XP_CONFIG.antiCheat.minVolumeKgForMilestone &&
    sessionTotalVolume > currentBests.maxSessionVolumeKg
  ) {
    milestones.push({
      type: 'volume_pb',
      label: 'Power Milestone: Session Volume PB',
      previousBest: currentBests.maxSessionVolumeKg,
      newBest: Math.round(sessionTotalVolume),
      xpBonus: XP_CONFIG.bonuses.powerMilestoneVolumePb,
    });
    nextBests.maxSessionVolumeKg = Math.round(sessionTotalVolume);
  }

  // Session-wide Peak RPE Power Milestone
  if (
    sessionPeakRpe >= XP_CONFIG.antiCheat.minRpeForMilestone &&
    sessionPeakRpe > currentBests.maxSessionRpe
  ) {
    milestones.push({
      type: 'rpe_pb',
      label: 'Power Milestone: Peak RPE PB',
      previousBest: currentBests.maxSessionRpe,
      newBest: Number(sessionPeakRpe.toFixed(1)),
      xpBonus: XP_CONFIG.bonuses.powerMilestoneRpePb,
    });
    nextBests.maxSessionRpe = Number(sessionPeakRpe.toFixed(1));
  }

  // Exercise-level Volume PB fallback if session PB wasn't already awarded for volume
  if (!milestones.some((m) => m.type === 'volume_pb')) {
    const bestExerciseVolumeHit = exercises.find((ex) => {
      const prev = currentBests.exerciseMaxVolumeKg[ex.exerciseId] ?? 0;
      return (
        ex.totalVolumeKg >= XP_CONFIG.antiCheat.minVolumeKgForMilestone &&
        ex.totalVolumeKg > prev
      );
    });
    if (bestExerciseVolumeHit) {
      const prev = currentBests.exerciseMaxVolumeKg[bestExerciseVolumeHit.exerciseId] ?? 0;
      milestones.push({
        type: 'volume_pb',
        exerciseId: bestExerciseVolumeHit.exerciseId,
        label: `Power Milestone: ${bestExerciseVolumeHit.name} Volume PB`,
        previousBest: prev,
        newBest: Math.round(bestExerciseVolumeHit.totalVolumeKg),
        xpBonus: XP_CONFIG.bonuses.powerMilestoneVolumePb,
      });
    }
  }

  // Exercise-level RPE PB fallback if session PB wasn't already awarded for RPE
  if (!milestones.some((m) => m.type === 'rpe_pb')) {
    const bestExerciseRpeHit = exercises.find((ex) => {
      const prev = currentBests.exerciseMaxRpe[ex.exerciseId] ?? 0;
      return ex.peakRpe >= XP_CONFIG.antiCheat.minRpeForMilestone && ex.peakRpe > prev;
    });
    if (bestExerciseRpeHit) {
      const prev = currentBests.exerciseMaxRpe[bestExerciseRpeHit.exerciseId] ?? 0;
      milestones.push({
        type: 'rpe_pb',
        exerciseId: bestExerciseRpeHit.exerciseId,
        label: `Power Milestone: ${bestExerciseRpeHit.name} RPE PB`,
        previousBest: prev,
        newBest: Number(bestExerciseRpeHit.peakRpe.toFixed(1)),
        xpBonus: XP_CONFIG.bonuses.powerMilestoneRpePb,
      });
    }
  }

  const totalBonusXp = milestones.reduce((sum, m) => sum + m.xpBonus, 0);

  return {
    milestones,
    totalBonusXp,
    updatedBests: nextBests,
  };
}

export function createXpEvent(params: {
  type: XpEventType;
  amount: number;
  label: string;
  dateKey?: string;
  timestamp?: string;
  referenceId?: string;
}): XpEvent {
  const now = params.timestamp ? new Date(params.timestamp) : new Date();
  return {
    id: `xp_${now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
    type: params.type,
    amount: params.amount,
    label: params.label,
    timestamp: now.toISOString(),
    dateKey: params.dateKey ?? toLocalDateKey(now),
    referenceId: params.referenceId,
  };
}

/**
 * Calculates total XP from event log (XP is never lost).
 */
export function sumXpEvents(events: XpEvent[]): number {
  return events.reduce((total, ev) => total + Math.max(0, ev.amount), 0);
}
