import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ageYearsToRange,
  buildAtlasOnboardingPlan,
  cmToFeetInches,
  feetInchesToCm,
  kgToLb,
  lbToKg,
  requiresDoctorCheck,
  sanitizeDecimal,
  sanitizeDigits,
  validateHeightCm,
  validateHeightFeetInches,
  validateWeight,
} from './onboardingPlanService.ts';
import type { OnboardingAnswers } from '../types';

function makeAnswers(overrides: Partial<OnboardingAnswers> = {}): OnboardingAnswers {
  return {
    name: 'Sam',
    mainGoal: 'build_muscle',
    ageYears: 28,
    ageRange: '25_34',
    heightCm: 175,
    weightKg: 74,
    dailyActivity: 'mostly_sitting',
    experience: 'beginner',
    trainingLocation: 'gym',
    equipment: ['dumbbells', 'bodyweight'],
    daysPerWeek: 3,
    sessionMinutes: 45,
    safetyFlags: [],
    safetyNotes: '',
    ...overrides,
  };
}

test('always builds a workout split plan (no athlete programs)', () => {
  const plan = buildAtlasOnboardingPlan(
    makeAnswers({ mainGoal: 'build_muscle', daysPerWeek: 6, experience: 'intermediate' })
  );
  assert.equal(plan.recommendedKind, 'split');
  assert.equal(plan.recommendedItemId, 'split_ppl');
  assert.equal(plan.requiresDoctorClearance, false);
});

test('adapts safely for under-18, 55+, beginner, and short sessions', () => {
  const teenPlan = buildAtlasOnboardingPlan(
    makeAnswers({ ageYears: 16, ageRange: 'under_18', experience: 'beginner', sessionMinutes: 20 })
  );
  assert.ok(teenPlan.adaptations.some((a) => /youth-safe/i.test(a)));
  assert.ok(teenPlan.adaptations.some((a) => /beginner/i.test(a)));
  assert.ok(teenPlan.adaptations.some((a) => /20-min/i.test(a)));

  const seniorPlan = buildAtlasOnboardingPlan(
    makeAnswers({ ageYears: 61, ageRange: '55_plus', experience: 'beginner' })
  );
  assert.ok(seniorPlan.adaptations.some((a) => /joint-friendly/i.test(a)));
});

test('flags doctor clearance for injury, medical condition, or pregnancy', () => {
  const preg = buildAtlasOnboardingPlan(makeAnswers({ safetyFlags: ['pregnancy'] }));
  assert.equal(preg.requiresDoctorClearance, true);
  assert.match(preg.safetyMessage ?? '', /doctor/i);
  assert.ok(preg.adaptations.some((a) => /pregnancy/i.test(a)));

  const med = buildAtlasOnboardingPlan(makeAnswers({ safetyFlags: ['medical_condition'] }));
  assert.equal(med.requiresDoctorClearance, true);
  assert.match(med.safetyMessage ?? '', /doctor/i);

  const noteOnly = buildAtlasOnboardingPlan(makeAnswers({ safetyNotes: 'Right shoulder pain' }));
  assert.equal(noteOnly.requiresDoctorClearance, true);
  assert.equal(requiresDoctorCheck(makeAnswers({ safetyNotes: 'None' })), false);
});

test('home bodyweight and outdoors select matching splits', () => {
  const home = buildAtlasOnboardingPlan(
    makeAnswers({ trainingLocation: 'home', equipment: ['bodyweight'] })
  );
  assert.equal(home.recommendedItemId, 'split_home_no_equip');

  const outdoors = buildAtlasOnboardingPlan(
    makeAnswers({ trainingLocation: 'outdoors', mainGoal: 'get_stronger', experience: 'intermediate' })
  );
  assert.equal(outdoors.recommendedItemId, 'split_calisthenics');
});

test('height and weight sanitizers and validators reject invalid input', () => {
  assert.equal(sanitizeDigits('17a5e-cm', 3), '175');
  assert.equal(sanitizeDigits('99999', 3), '999');
  assert.equal(sanitizeDecimal('74.5.2kg', 5), '74.5');

  assert.deepEqual(validateHeightCm(''), { valid: true, valueCm: null, error: '' });
  assert.equal(validateHeightCm('178').valid, true);
  assert.equal(validateHeightCm('178').valueCm, 178);
  assert.equal(validateHeightCm('50').valid, false);
  assert.equal(validateHeightCm('300').valid, false);
  assert.equal(validateHeightCm('abc').valid, false);

  assert.equal(validateHeightFeetInches('', '').valid, true);
  assert.equal(validateHeightFeetInches('5', '10').valueCm, 178);
  assert.equal(validateHeightFeetInches('2', '5').valid, false);
  assert.equal(validateHeightFeetInches('5', '12').valid, false);
  assert.equal(validateHeightFeetInches('', '8').valid, false);

  assert.equal(validateWeight('74.5', 'kg').valueKg, 74.5);
  assert.equal(validateWeight('10', 'kg').valid, false);
  assert.equal(validateWeight('600', 'lb').valid, false);
});

test('unit conversions and age range mapping work accurately', () => {
  assert.equal(ageYearsToRange(17, '25_34'), 'under_18');
  assert.equal(ageYearsToRange(30, '25_34'), '25_34');
  assert.equal(ageYearsToRange(58, '25_34'), '55_plus');

  const cm = feetInchesToCm(5, 10);
  assert.equal(cm, 178);
  assert.deepEqual(cmToFeetInches(178), { feet: 5, inches: 10 });

  assert.equal(kgToLb(70), 154);
  assert.ok(Math.abs(lbToKg(154) - 69.9) <= 0.2);
});
