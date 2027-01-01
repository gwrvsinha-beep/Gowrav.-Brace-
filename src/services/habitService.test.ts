import test from 'node:test';
import assert from 'node:assert/strict';
import { getWeeklyReportUnlockStatus, habitService } from './habitService';

test('generateDailyHabitsForGoal tailors habits to typed free-form goals', () => {
  const runHabits = habitService.generateDailyHabitsForGoal({
    profile: {
      goal: 'stay_consistent',
      customGoalText: 'Run a 5K without stopping in 8 weeks',
      experience: 'intermediate',
      injuriesOrLimits: 'None',
    },
    dateKey: '2026-12-29',
    rotationIndex: 0,
  });

  assert.equal(runHabits.length, 5);
  assert.ok(
    runHabits.some((h) => /jog|run|stride|calf|walk|breathing/i.test(h.title)),
    'Expected running-oriented habit for 5K goal'
  );

  const pullupHabits = habitService.generateDailyHabitsForGoal({
    profile: {
      goal: 'stay_consistent',
      customGoalText: 'Do 10 strict pull-ups and build upper-body strength',
      experience: 'intermediate',
      injuriesOrLimits: 'None',
    },
    dateKey: '2026-12-29',
    rotationIndex: 0,
  });

  assert.equal(pullupHabits.length, 5);
  assert.ok(
    pullupHabits.some((h) => /dead hang|pull-up|protein|working set|scapular|lat|creatine/i.test(h.title)),
    'Expected strength-oriented habit for pull-up goal'
  );
});

test('daily habit rotation produces fresh non-repeating habits each new day', () => {
  const day1 = habitService.generateDailyHabitsForGoal({
    profile: {
      goal: 'build_strength',
      customGoalText: 'Get stronger and hit 10 pull-ups',
      experience: 'intermediate',
      injuriesOrLimits: 'None',
    },
    dateKey: '2026-12-29',
    rotationIndex: 0,
  });

  const day2 = habitService.generateDailyHabitsForGoal({
    profile: {
      goal: 'build_strength',
      customGoalText: 'Get stronger and hit 10 pull-ups',
      experience: 'intermediate',
      injuriesOrLimits: 'None',
    },
    dateKey: '2026-12-30',
    rotationIndex: 1,
    previousHabitTitles: day1.map((h) => h.title),
  });

  const day1Titles = new Set(day1.map((h) => h.title));
  const overlapCount = day2.filter((h) => day1Titles.has(h.title)).length;
  assert.ok(overlapCount < day2.length, 'Day 2 habits should rotate to new habits');
  assert.equal(overlapCount, 0, 'With large enough pool, Day 2 should have zero repeated titles');
});

test('shouldRotateDailyHabits detects new local date cleanly', () => {
  assert.equal(habitService.shouldRotateDailyHabits(null, '2026-12-29'), true);
  assert.equal(habitService.shouldRotateDailyHabits('2026-12-28', '2026-12-29'), true);
  assert.equal(habitService.shouldRotateDailyHabits('2026-12-29', '2026-12-29'), false);
});

test('calculateCurrentStreak preserves streak across archived daily rotated habits', () => {
  const refDate = new Date(2026, 11, 29, 10, 0, 0);
  const archived = habitService.createSampleHabits(refDate);
  // Brand new rotated habits for today have zero completions yet
  const freshToday = habitService.generateDailyHabitsForGoal({
    profile: {
      goal: 'build_strength',
      customGoalText: 'Do 10 pull-ups',
      experience: 'intermediate',
      injuriesOrLimits: 'None',
    },
    dateKey: '2026-12-29',
    rotationIndex: 1,
  });

  const streak = habitService.calculateCurrentStreak(freshToday, refDate, archived);
  assert.equal(streak, 15);
});

test('getWeeklyReportUnlockStatus gates weekly report strictly behind 7 consecutive days', () => {
  const day0 = getWeeklyReportUnlockStatus(0);
  assert.equal(day0.unlocked, false);
  assert.equal(day0.daysRemaining, 7);

  const day6 = getWeeklyReportUnlockStatus(6);
  assert.equal(day6.unlocked, false);
  assert.equal(day6.currentDays, 6);
  assert.equal(day6.daysRemaining, 1);

  const day7 = getWeeklyReportUnlockStatus(7);
  assert.equal(day7.unlocked, true);
  assert.equal(day7.daysRemaining, 0);
  assert.equal(day7.progressRatio, 1);

  const day15 = getWeeklyReportUnlockStatus(15);
  assert.equal(day15.unlocked, true);
  assert.equal(day15.currentDays, 7);
});
