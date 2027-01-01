import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, XP_CONFIG } from '../config/xp.config';
import {
  canAwardHabitXp,
  canAwardWorkoutXp,
  checkLevelUp,
  createXpEvent,
  evaluatePowerMilestones,
  getLevelForXp,
  getLevelProgress,
  getWorkoutBaseXp,
} from './xp';

test('level curve thresholds match alternating +70 / +45 progression', () => {
  assert.deepEqual(
    LEVELS.map((l) => [l.name, l.minXp]),
    [
      ['Recruit', 0],
      ['Guardian', 500],
      ['Sentinel', 1070],
      ['Reaper', 1685],
      ['Warlord', 2370],
      ['Champion', 3100],
      ['Immortal', 3900],
    ]
  );
});

test('level boundaries resolve accurately at 499, 500, 1069, 1070, 3899, 3900', () => {
  assert.equal(getLevelForXp(499).name, 'Recruit');
  assert.equal(getLevelForXp(500).name, 'Guardian');
  assert.equal(getLevelForXp(1069).name, 'Guardian');
  assert.equal(getLevelForXp(1070).name, 'Sentinel');
  assert.equal(getLevelForXp(3899).name, 'Champion');
  assert.equal(getLevelForXp(3900).name, 'Immortal');
  assert.equal(getLevelForXp(9999).name, 'Immortal');
});

test('level progress bar ratio and MAX LEVEL state compute cleanly', () => {
  const mid = getLevelProgress(250);
  assert.equal(mid.currentLevel.name, 'Recruit');
  assert.equal(mid.nextLevel?.name, 'Guardian');
  assert.equal(mid.progressRatio, 0.5);
  assert.equal(mid.isMaxLevel, false);

  const max = getLevelProgress(3900);
  assert.equal(max.currentLevel.name, 'Immortal');
  assert.equal(max.nextLevel, null);
  assert.equal(max.progressRatio, 1);
  assert.equal(max.isMaxLevel, true);
});

test('multi-level jump reports all crossed levels and highest level reached', () => {
  const jump = checkLevelUp(100, 1800);
  assert.equal(jump.leveledUp, true);
  assert.equal(jump.previousLevel.name, 'Recruit');
  assert.equal(jump.newLevel.name, 'Reaper');
  assert.deepEqual(
    jump.levelsCrossed.map((l) => l.name),
    ['Guardian', 'Sentinel', 'Reaper']
  );
});

test('anti-cheat rules enforce once-per-day habit XP and 2-per-day min-duration workout XP', () => {
  const today = '2026-11-28';
  const events = [
    createXpEvent({ type: 'habit', amount: 10, label: 'Hydrate', dateKey: today, referenceId: 'h1' }),
    createXpEvent({ type: 'workout', amount: 100, label: 'Upper Body', dateKey: today }),
    createXpEvent({ type: 'workout', amount: 50, label: 'Mobility', dateKey: today }),
  ];

  assert.equal(canAwardHabitXp('h1', today, events), false);
  assert.equal(canAwardHabitXp('h2', today, events), true);

  assert.equal(getWorkoutBaseXp(3), 0);
  assert.equal(getWorkoutBaseXp(15), 50);
  assert.equal(getWorkoutBaseXp(35), 100);
  assert.equal(getWorkoutBaseXp(55), 150);

  assert.equal(canAwardWorkoutXp(3, today, events).allowed, false);
  assert.equal(canAwardWorkoutXp(30, today, events).allowed, false);
  assert.equal(canAwardWorkoutXp(30, '2026-11-29', events).allowed, true);
});

test('Power Milestone XP bonus triggers on new personal best in RPE or Volume', () => {
  const currentBests = {
    maxSessionVolumeKg: 1000,
    maxSessionRpe: 8,
    exerciseMaxVolumeKg: { ex1: 500 },
    exerciseMaxRpe: { ex1: 8 },
  };

  const noPbResult = evaluatePowerMilestones(
    [
      {
        exerciseId: 'ex1',
        name: 'Goblet Squat',
        sets: [{ setNumber: 1, weightKg: 20, reps: 10, rpe: 7.5, completed: true }],
        totalVolumeKg: 400,
        peakRpe: 7.5,
      },
    ],
    currentBests
  );
  assert.equal(noPbResult.milestones.length, 0);
  assert.equal(noPbResult.totalBonusXp, 0);

  const pbResult = evaluatePowerMilestones(
    [
      {
        exerciseId: 'ex1',
        name: 'Goblet Squat',
        sets: [
          { setNumber: 1, weightKg: 30, reps: 12, rpe: 9, completed: true },
          { setNumber: 2, weightKg: 30, reps: 12, rpe: 9, completed: true },
          { setNumber: 3, weightKg: 30, reps: 12, rpe: 9, completed: true },
        ],
        totalVolumeKg: 1080,
        peakRpe: 9,
      },
    ],
    currentBests
  );

  assert.equal(pbResult.milestones.length, 2);
  assert.equal(
    pbResult.totalBonusXp,
    XP_CONFIG.bonuses.powerMilestoneVolumePb + XP_CONFIG.bonuses.powerMilestoneRpePb
  );
  assert.equal(pbResult.updatedBests.maxSessionVolumeKg, 1080);
  assert.equal(pbResult.updatedBests.maxSessionRpe, 9);
});
