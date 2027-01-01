import { ALL_WORKOUT_SPLITS } from './workoutSplitsService.ts';
import type {
  AgeRange,
  FitnessGoal,
  OnboardingAnswers,
  OnboardingGoalId,
} from '../types';
import type { WorkoutSplit } from '../types/workoutSplits';

export interface AtlasOnboardingPlan {
  recommendedItemId: string;
  recommendedName: string;
  recommendedKind: 'split';
  image: string;
  scheduleSummary: string;
  sessionDurationMinutes: number;
  daysPerWeek: number;
  intensityGuidance: string;
  volumeGuidance: string;
  adaptations: string[];
  requiresDoctorClearance: boolean;
  safetyMessage: string | null;
}

export const ONBOARDING_GOAL_TO_FITNESS_GOAL: Record<OnboardingGoalId, FitnessGoal> = {
  lose_fat: 'lose_fat',
  build_muscle: 'build_strength',
  get_stronger: 'build_strength',
  improve_fitness: 'improve_endurance',
  stay_healthy: 'stay_consistent',
};

export const ONBOARDING_GOAL_LABEL: Record<OnboardingGoalId, string> = {
  lose_fat: 'Lose fat',
  build_muscle: 'Build muscle',
  get_stronger: 'Get stronger',
  improve_fitness: 'Improve fitness',
  stay_healthy: 'Stay healthy',
};

export function ageYearsToRange(ageYears: number | null, fallback: AgeRange): AgeRange {
  if (ageYears === null || Number.isNaN(ageYears)) return fallback;
  if (ageYears < 18) return 'under_18';
  if (ageYears <= 24) return '18_24';
  if (ageYears <= 34) return '25_34';
  if (ageYears <= 44) return '35_44';
  if (ageYears <= 54) return '45_54';
  return '55_plus';
}

export function formatSafetySummary(answers: Pick<OnboardingAnswers, 'safetyFlags' | 'safetyNotes'>): string {
  const parts: string[] = [];
  if (answers.safetyFlags.includes('injury')) parts.push('Injury / joint limit');
  if (answers.safetyFlags.includes('medical_condition')) parts.push('Medical condition');
  if (answers.safetyFlags.includes('pregnancy')) parts.push('Pregnancy');
  const note = answers.safetyNotes.trim();
  if (note && note.toLowerCase() !== 'none') parts.push(note);
  return parts.length > 0 ? parts.join(' · ') : 'None';
}

export function requiresDoctorCheck(answers: Pick<OnboardingAnswers, 'safetyFlags' | 'safetyNotes'>): boolean {
  if (answers.safetyFlags.length > 0) return true;
  const note = answers.safetyNotes.trim().toLowerCase();
  if (!note || note === 'none' || note === 'no' || note === 'n/a') return false;
  return true;
}

function findSplit(id: string): WorkoutSplit {
  return ALL_WORKOUT_SPLITS.find((s) => s.id === id) ?? ALL_WORKOUT_SPLITS[0];
}

export function buildAtlasOnboardingPlan(answers: OnboardingAnswers): AtlasOnboardingPlan {
  const doctorCheck = requiresDoctorCheck(answers);
  const adaptations: string[] = [];

  const bodyweightOnly =
    answers.equipment.length === 0 ||
    (answers.equipment.length === 1 && answers.equipment[0] === 'bodyweight');

  let chosenSplit: WorkoutSplit;
  if (answers.trainingLocation === 'home' && bodyweightOnly) {
    chosenSplit = findSplit('split_home_no_equip');
  } else if (answers.trainingLocation === 'outdoors') {
    chosenSplit =
      answers.mainGoal === 'get_stronger' || answers.mainGoal === 'build_muscle'
        ? findSplit('split_calisthenics')
        : findSplit('split_hiit_circuit');
  } else if (answers.experience === 'beginner') {
    chosenSplit = answers.daysPerWeek <= 3 ? findSplit('split_full_body') : findSplit('split_upper_lower');
  } else if (answers.mainGoal === 'lose_fat') {
    chosenSplit = answers.daysPerWeek >= 5 ? findSplit('split_hybrid') : findSplit('split_hiit_circuit');
  } else if (answers.mainGoal === 'get_stronger') {
    if (answers.daysPerWeek <= 3) chosenSplit = findSplit('split_five_x_five');
    else if (answers.experience === 'advanced') chosenSplit = findSplit('split_powerlifting');
    else chosenSplit = findSplit('split_phul');
  } else if (answers.mainGoal === 'build_muscle') {
    if (answers.daysPerWeek <= 3) chosenSplit = findSplit('split_full_body');
    else if (answers.daysPerWeek === 4) chosenSplit = findSplit('split_upper_lower');
    else if (answers.daysPerWeek === 5) chosenSplit = findSplit('split_ppl_ul');
    else chosenSplit = findSplit('split_ppl');
  } else if (answers.mainGoal === 'improve_fitness') {
    chosenSplit = answers.daysPerWeek >= 4 ? findSplit('split_hybrid') : findSplit('split_full_body');
  } else {
    chosenSplit = answers.daysPerWeek <= 3 ? findSplit('split_full_body') : findSplit('split_upper_lower');
  }

  // Age adaptations
  const ageVal = answers.ageYears;
  if (answers.ageRange === 'under_18' || (ageVal !== null && ageVal < 18)) {
    adaptations.push('Youth-safe focus: lighter loads, crisp movement patterns, and full rest between sets.');
  } else if (answers.ageRange === '55_plus' || (ageVal !== null && ageVal >= 55)) {
    adaptations.push('Joint-friendly pacing: longer warm-ups, controlled tempos, and extra recovery days.');
  } else if (answers.ageRange === '45_54' || (ageVal !== null && ageVal >= 45)) {
    adaptations.push('Added warm-up mobility and steady progression to protect joints and tendons.');
  }

  // Experience adaptations
  let intensityGuidance = '';
  let volumeGuidance = '';
  if (answers.experience === 'beginner') {
    intensityGuidance = 'Start lighter to master form first (leave 2–3 reps in reserve).';
    volumeGuidance = '2–3 controlled working sets per exercise across the week.';
    adaptations.push('Beginner ramp-in: practice technique before increasing weight or speed.');
  } else if (answers.experience === 'intermediate') {
    intensityGuidance = 'Strength ~80% 1RM · Power 30–70% 1RM moved fast.';
    volumeGuidance = 'Target ~10 sets per major muscle each week across 2+ sessions.';
  } else {
    intensityGuidance = 'Strength ~80–85% 1RM · Speed/power sets 30–70% 1RM fast.';
    volumeGuidance = '10–14 weekly sets per muscle with planned deloads and fatigue control.';
  }

  // Session length adaptations
  if (answers.sessionMinutes <= 25) {
    adaptations.push(`Compact ${answers.sessionMinutes}-min format: focus on 3–4 core movements per day with shorter rests.`);
  } else if (answers.sessionMinutes <= 40) {
    adaptations.push(`Focused ${answers.sessionMinutes}-min sessions: trim optional accessory sets if short on time.`);
  } else {
    adaptations.push(`Full ${answers.sessionMinutes}-min sessions: room for thorough warm-up, main lifts, and accessories.`);
  }

  // Daily activity adaptation
  if (answers.dailyActivity === 'very_physical') {
    adaptations.push('High daily physical workload noted: keep optional extra conditioning light so recovery stays strong.');
  } else if (answers.dailyActivity === 'mostly_sitting') {
    adaptations.push('Desk-day warm-up: extra hip-flexor, thoracic, and glute activation before lifting.');
  }

  // Location / equipment adaptation
  if (answers.trainingLocation === 'home') {
    adaptations.push('Home-ready swaps included for any gym machine movements.');
  } else if (answers.trainingLocation === 'outdoors') {
    adaptations.push('Outdoor-friendly setup prioritizing bodyweight, pull-up bars, bands, and turf/field work.');
  }

  // Injury, medical condition, or pregnancy safety rules
  let safetyMessage: string | null = null;
  if (doctorCheck) {
    const reasons: string[] = [];
    if (answers.safetyFlags.includes('pregnancy')) {
      reasons.push('pregnancy');
      adaptations.push('Pregnancy adjustments: avoid maximal breath-holding, heavy supine pressure late in pregnancy, and high-impact jumps.');
    }
    if (answers.safetyFlags.includes('medical_condition')) {
      reasons.push('a medical condition');
      adaptations.push('Medical pacing: stay at conversational-to-moderate effort and stop immediately for dizziness, chest pain, or shortness of breath.');
    }
    if (answers.safetyFlags.includes('injury') || (answers.safetyNotes.trim() && answers.safetyNotes.trim().toLowerCase() !== 'none')) {
      reasons.push('an injury or movement limit');
      adaptations.push('Injury protection: use the Easier Option on any exercise that causes pain and skip aggravating ranges of motion.');
    }
    const reasonText = reasons.length > 0 ? reasons.join(', ') : 'health considerations';
    safetyMessage = `Because you reported ${reasonText}, please check with a doctor or qualified clinician before starting or changing this workout plan.`;
  }

  return {
    recommendedItemId: chosenSplit.id,
    recommendedName: chosenSplit.name,
    recommendedKind: 'split',
    image: chosenSplit.image,
    scheduleSummary: `${answers.daysPerWeek} days/week · ${answers.sessionMinutes} min · ${chosenSplit.level}`,
    sessionDurationMinutes: answers.sessionMinutes,
    daysPerWeek: answers.daysPerWeek,
    intensityGuidance,
    volumeGuidance,
    adaptations,
    requiresDoctorClearance: doctorCheck,
    safetyMessage,
  };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54);
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / 2.54);
  return {
    feet: Math.floor(totalInches / 12),
    inches: totalInches % 12,
  };
}

export function lbToKg(lb: number): number {
  return Math.round((lb / 2.20462) * 10) / 10;
}

export function kgToLb(kg: number): number {
  return Math.round(kg * 2.20462);
}

export const HEIGHT_CM_MIN = 100;
export const HEIGHT_CM_MAX = 250;
export const HEIGHT_FT_MIN = 3;
export const HEIGHT_FT_MAX = 8;
export const HEIGHT_IN_MIN = 0;
export const HEIGHT_IN_MAX = 11;
export const WEIGHT_KG_MIN = 30;
export const WEIGHT_KG_MAX = 250;
export const WEIGHT_LB_MIN = 66;
export const WEIGHT_LB_MAX = 550;

/**
 * Strips every non-digit character and enforces maxLength so letters, signs, or exponents cannot be entered.
 */
export function sanitizeDigits(raw: string, maxLength: number): string {
  return raw.replace(/\D/g, '').slice(0, maxLength);
}

/**
 * Keeps only digits and at most one decimal point (with 1 decimal digit max).
 */
export function sanitizeDecimal(raw: string, maxLength = 5): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx === -1) return cleaned.slice(0, maxLength);
  const intPart = cleaned.slice(0, dotIdx);
  const fracPart = cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 1);
  return `${intPart}.${fracPart}`.slice(0, maxLength);
}

export function validateHeightCm(raw: string): {
  valid: boolean;
  valueCm: number | null;
  error: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, valueCm: null, error: '' };
  if (!/^\d+$/.test(trimmed)) {
    return { valid: false, valueCm: null, error: 'Use whole numbers only (cm).' };
  }
  const n = Number(trimmed);
  if (n < HEIGHT_CM_MIN || n > HEIGHT_CM_MAX) {
    return {
      valid: false,
      valueCm: null,
      error: `Enter a height between ${HEIGHT_CM_MIN} and ${HEIGHT_CM_MAX} cm.`,
    };
  }
  return { valid: true, valueCm: n, error: '' };
}

export function validateHeightFeetInches(
  ftRaw: string,
  inRaw: string
): {
  valid: boolean;
  valueCm: number | null;
  error: string;
} {
  const ftTrim = ftRaw.trim();
  const inTrim = inRaw.trim();
  if (!ftTrim && !inTrim) return { valid: true, valueCm: null, error: '' };
  if (!ftTrim) {
    return { valid: false, valueCm: null, error: 'Enter feet (3 to 8) or clear inches.' };
  }
  if (!/^\d+$/.test(ftTrim) || (inTrim && !/^\d+$/.test(inTrim))) {
    return { valid: false, valueCm: null, error: 'Use whole numbers only for feet and inches.' };
  }
  const ft = Number(ftTrim);
  const inc = inTrim ? Number(inTrim) : 0;
  if (ft < HEIGHT_FT_MIN || ft > HEIGHT_FT_MAX) {
    return {
      valid: false,
      valueCm: null,
      error: `Feet must be between ${HEIGHT_FT_MIN} and ${HEIGHT_FT_MAX}.`,
    };
  }
  if (inc < HEIGHT_IN_MIN || inc > HEIGHT_IN_MAX) {
    return {
      valid: false,
      valueCm: null,
      error: `Inches must be between ${HEIGHT_IN_MIN} and ${HEIGHT_IN_MAX}.`,
    };
  }
  const cm = feetInchesToCm(ft, inc);
  if (cm < HEIGHT_CM_MIN || cm > HEIGHT_CM_MAX) {
    return {
      valid: false,
      valueCm: null,
      error: `Enter a height between 3 ft 4 in and 8 ft 2 in.`,
    };
  }
  return { valid: true, valueCm: cm, error: '' };
}

export function validateWeight(
  raw: string,
  unit: 'kg' | 'lb'
): {
  valid: boolean;
  valueKg: number | null;
  error: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, valueKg: null, error: '' };
  if (!/^\d+(\.\d)?$/.test(trimmed)) {
    return { valid: false, valueKg: null, error: `Enter a valid number in ${unit}.` };
  }
  const n = Number(trimmed);
  if (unit === 'lb') {
    if (n < WEIGHT_LB_MIN || n > WEIGHT_LB_MAX) {
      return {
        valid: false,
        valueKg: null,
        error: `Enter a weight between ${WEIGHT_LB_MIN} and ${WEIGHT_LB_MAX} lb.`,
      };
    }
    return { valid: true, valueKg: lbToKg(n), error: '' };
  }
  if (n < WEIGHT_KG_MIN || n > WEIGHT_KG_MAX) {
    return {
      valid: false,
      valueKg: null,
      error: `Enter a weight between ${WEIGHT_KG_MIN} and ${WEIGHT_KG_MAX} kg.`,
    };
  }
  return { valid: true, valueKg: Math.round(n * 10) / 10, error: '' };
}
