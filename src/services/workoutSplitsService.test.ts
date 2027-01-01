import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ALL_CATALOG_ITEMS,
  ALL_LIBRARY_EXERCISES,
  ALL_WORKOUT_SPLITS,
  TRAINING_RULES,
  filterCatalogItems,
  filterLibraryExercises,
  getRecommendedSplit,
  getSwapAlternatives,
  getTodayWorkoutForSplit,
  groupSplitsByDays,
  parseDefaultReps,
  parseRestSeconds,
  parseSetCount,
} from './workoutSplitsService.ts';

const REQUIRED_SPLIT_NAMES = [
  'Full Body',
  'Upper/Lower',
  'Push/Pull/Legs',
  'PPL + Upper/Lower',
  'Arnold Split',
  'Body-Part (Bro) Split',
  'PHUL',
  'PHAT',
  'Anterior/Posterior',
  'Torso/Limbs',
  'Push/Pull',
  '5x5 Strength',
  'Powerlifting',
  'Olympic Weightlifting',
  'Calisthenics',
  'Home/No Equipment',
  'HIIT/Circuit',
  'Hybrid (strength + cardio)',
];

test('contains all 18 requested workout splits and zero athlete programs', () => {
  assert.equal(ALL_WORKOUT_SPLITS.length, 18);
  assert.equal(ALL_CATALOG_ITEMS.length, 18);

  const splitNames = ALL_WORKOUT_SPLITS.map((s) => s.name);
  for (const name of REQUIRED_SPLIT_NAMES) {
    assert.ok(splitNames.includes(name), `Missing split: ${name}`);
  }
});

test('every workout day has warm-up and 5-7 complete exercises', () => {
  for (const split of ALL_WORKOUT_SPLITS) {
    assert.ok(split.days.length >= 2, `${split.name} should have at least 2 days`);
    assert.equal(split.weeklySchedule.length, 7, `${split.name} should have 7-day schedule`);
    for (const day of split.days) {
      assert.ok(day.warmup.trim().length > 10, `${split.name} ${day.title} missing warmup`);
      assert.ok(
        day.exercises.length >= 5 && day.exercises.length <= 7,
        `${split.name} ${day.title} has ${day.exercises.length} exercises (expected 5-7)`
      );
      for (const ex of day.exercises) {
        assert.ok(ex.name.trim(), 'exercise name required');
        assert.ok(ex.sets.trim(), 'sets required');
        assert.ok(ex.reps.trim(), 'reps required');
        assert.ok(ex.rest.trim(), 'rest required');
        assert.ok(ex.musclesWorked.trim(), 'musclesWorked required');
        assert.ok(ex.equipment.trim(), 'equipment required');
        assert.ok(ex.formTips.trim(), 'formTips required');
        assert.ok(ex.commonMistakes.trim(), 'commonMistakes required');
        assert.ok(ex.easierOption.trim(), 'easierOption required');
        assert.ok(ex.harderOption.trim(), 'harderOption required');
      }
    }
  }
});


test('all 18 split illustrations have unique paths existing on disk', () => {
  const seen = new Set<string>();
  for (const item of ALL_CATALOG_ITEMS) {
    assert.ok(!seen.has(item.image), `Duplicate image path: ${item.image}`);
    seen.add(item.image);
    const diskPath = path.join(process.cwd(), 'public', item.image);
    assert.ok(fs.existsSync(diskPath), `Image missing on disk: ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 10_000, `Image looks unexpectedly small: ${diskPath}`);
  }
});

test('training rules include all 5 required guidelines', () => {
  assert.equal(TRAINING_RULES.length, 5);
  const metrics = TRAINING_RULES.map((r) => r.metric).join(' ');
  assert.match(metrics, /2×/);
  assert.match(metrics, /80% 1RM/);
  assert.match(metrics, /10 sets/);
  assert.match(metrics, /30–70% 1RM/);
  assert.match(metrics, /Form First/i);
});

test('search, filters, favorites, and recommendation work accurately', () => {
  const byQuery = filterCatalogItems(ALL_WORKOUT_SPLITS, { query: 'deadlift' });
  assert.ok(byQuery.length >= 4);

  const byDays = filterCatalogItems(ALL_WORKOUT_SPLITS, { days: 3 });
  assert.ok(
    byDays.every(
      (s) =>
        s.daysPerWeek === 3 ||
        (s.kind === 'split' && s.scheduleOptions?.some((opt) => opt.daysPerWeek === 3))
    )
  );
  assert.ok(byDays.some((s) => s.name === 'Full Body'));
  assert.ok(byDays.some((s) => s.name === '5x5 Strength'));
  assert.ok(byDays.some((s) => s.name === 'Push/Pull/Legs'));

  const byEquip = filterCatalogItems(ALL_WORKOUT_SPLITS, { equipment: 'Bodyweight' });
  assert.ok(byEquip.some((s) => s.name === 'Home/No Equipment'));
  assert.ok(byEquip.some((s) => s.name === 'Calisthenics'));

  const favs = filterCatalogItems(ALL_CATALOG_ITEMS, {
    favoritesOnly: true,
    favoriteIds: ['split_ppl'],
  });
  assert.equal(favs.length, 1);

  const bodyweightRec = getRecommendedSplit({
    name: 'Sam',
    avatarInitials: 'SA',
    goal: 'build_strength',
    customGoalText: 'Get stronger',
    experience: 'beginner',
    daysPerWeek: 3,
    equipment: ['bodyweight'],
    injuriesOrLimits: 'None',
    ageRange: '25_34',
    heightCm: 175,
    weightKg: 70,
    weeklyWorkoutTarget: 3,
    onboardingCompleted: true,
    joinedDate: '2026-01-01',
  });
  assert.equal(bodyweightRec.id, 'split_home_no_equip');
});

test('Push/Pull/Legs includes exact Push, Pull, Legs exercises and 3-day/6-day options', () => {
  const ppl = ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_ppl');
  assert.ok(ppl, 'split_ppl missing');
  assert.ok(ppl.scheduleOptions && ppl.scheduleOptions.length === 2);

  const threeDay = ppl.scheduleOptions.find((o) => o.daysPerWeek === 3);
  const sixDay = ppl.scheduleOptions.find((o) => o.daysPerWeek === 6);
  assert.ok(threeDay && sixDay);
  assert.match(threeDay.recommendedFor ?? '', /beginner/i);
  assert.equal(threeDay.days.length, 3);
  assert.equal(sixDay.days.length, 6);

  assert.deepEqual(
    threeDay.days[0].exercises.map((e) => e.name),
    [
      'Bench Press',
      'Overhead Press',
      'Incline Dumbbell Press',
      'Lateral Raise',
      'Triceps Pushdown',
      'Overhead Triceps Extension',
    ]
  );
  assert.deepEqual(
    threeDay.days[1].exercises.map((e) => e.name),
    [
      'Deadlift',
      'Pull-up or Lat Pulldown',
      'Barbell Row',
      'Seated Cable Row',
      'Face Pull',
      'Dumbbell Curl',
    ]
  );
  assert.deepEqual(
    threeDay.days[2].exercises.map((e) => e.name),
    [
      'Squat',
      'Romanian Deadlift',
      'Leg Press',
      'Walking Lunge',
      'Leg Curl',
      'Calf Raise',
    ]
  );
});

test('library, swap alternatives, day grouping, and session parsers work accurately', () => {
  assert.ok(ALL_LIBRARY_EXERCISES.length >= 60, 'Expected rich deduplicated exercise library');

  const chestEx = filterLibraryExercises(ALL_LIBRARY_EXERCISES, '', 'Chest');
  assert.ok(chestEx.length >= 5);

  const benchSwaps = getSwapAlternatives({
    name: 'Bench Press',
    musclesWorked: 'Chest, Front Delts, Triceps',
  });
  assert.ok(benchSwaps.length >= 3);
  assert.ok(benchSwaps.every((s) => s.name.toLowerCase() !== 'bench press'));

  const groups = groupSplitsByDays(ALL_WORKOUT_SPLITS);
  assert.deepEqual(
    groups.map((g) => g.daysPerWeek),
    [3, 4, 5, 6]
  );
  assert.equal(
    groups.reduce((sum, g) => sum + g.splits.length, 0),
    18
  );

  const ppl = ALL_WORKOUT_SPLITS.find((s) => s.id === 'split_ppl')!;
  const today = getTodayWorkoutForSplit(ppl, new Date('2027-01-04T12:00:00Z')); // Monday
  assert.ok(today.exercises.length >= 5);

  assert.equal(parseSetCount('3'), 3);
  assert.equal(parseSetCount('3–4'), 4);
  assert.equal(parseRestSeconds('90 sec'), 90);
  assert.equal(parseRestSeconds('2 min'), 120);
  assert.equal(parseRestSeconds('60–90 sec'), 90);
  assert.equal(parseDefaultReps('8–12'), '10');
  assert.equal(parseDefaultReps('5'), '5');
});
