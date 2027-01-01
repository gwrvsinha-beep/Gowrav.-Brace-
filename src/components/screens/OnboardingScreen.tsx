import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  HEIGHT_CM_MAX,
  HEIGHT_CM_MIN,
  ONBOARDING_GOAL_LABEL,
  ONBOARDING_GOAL_TO_FITNESS_GOAL,
  ageYearsToRange,
  buildAtlasOnboardingPlan,
  cmToFeetInches,
  formatSafetySummary,
  kgToLb,
  sanitizeDecimal,
  sanitizeDigits,
  validateHeightCm,
  validateHeightFeetInches,
  validateWeight,
} from '../../services/onboardingPlanService';
import { useBraceStore } from '../../store/useBraceStore';
import { ThemeSwitch } from '../ui/ThemeSwitch';
import type {
  AgeRange,
  DailyActivityLevel,
  EquipmentType,
  ExperienceLevel,
  OnboardingAnswers,
  OnboardingGoalId,
  SafetyFlag,
  TrainingLocation,
} from '../../types';

const GOAL_OPTIONS: Array<{ id: OnboardingGoalId; label: string; detail: string }> = [
  { id: 'lose_fat', label: 'Lose fat', detail: 'Conditioning & sustainable movement habits' },
  { id: 'build_muscle', label: 'Build muscle', detail: 'Balanced weekly volume across all muscles' },
  { id: 'get_stronger', label: 'Get stronger', detail: 'Progressive compound strength work' },
  { id: 'improve_fitness', label: 'Improve fitness', detail: 'Stamina, strength & everyday energy' },
  { id: 'stay_healthy', label: 'Stay healthy', detail: 'Consistent, joint-friendly weekly rhythm' },
];

const AGE_OPTIONS: Array<{ id: AgeRange; label: string }> = [
  { id: 'under_18', label: 'Under 18' },
  { id: '18_24', label: '18–24' },
  { id: '25_34', label: '25–34' },
  { id: '35_44', label: '35–44' },
  { id: '45_54', label: '45–54' },
  { id: '55_plus', label: '55+' },
];

const DAILY_ACTIVITY_OPTIONS: Array<{ id: DailyActivityLevel; label: string; detail: string }> = [
  { id: 'mostly_sitting', label: 'Mostly sitting', detail: 'Desk work or long periods seated' },
  { id: 'lightly_active', label: 'Lightly active', detail: 'Light walking and errands during the day' },
  { id: 'on_feet_often', label: 'On my feet often', detail: 'Standing, walking, or moving most of the day' },
  { id: 'very_physical', label: 'Very physical work', detail: 'Heavy lifting, manual labor, or constant motion' },
];

const EXPERIENCE_OPTIONS: Array<{ id: ExperienceLevel; label: string; detail: string }> = [
  { id: 'beginner', label: 'Beginner', detail: 'New to structured training or starting back up' },
  { id: 'intermediate', label: 'Intermediate', detail: 'Training consistently for 6+ months' },
  { id: 'advanced', label: 'Advanced', detail: 'Years of structured strength or sport training' },
];

const LOCATION_OPTIONS: Array<{ id: TrainingLocation; label: string; detail: string }> = [
  { id: 'gym', label: 'Gym', detail: 'Full racks, benches, cables, and machines' },
  { id: 'home', label: 'Home', detail: 'Living room, garage, or spare space' },
  { id: 'outdoors', label: 'Outdoors', detail: 'Park bars, track, field, or open turf' },
];

const EQUIPMENT_OPTIONS: Array<{ id: EquipmentType; label: string }> = [
  { id: 'bodyweight', label: 'Bodyweight Only' },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'barbell', label: 'Barbell & Rack' },
  { id: 'kettlebells', label: 'Kettlebells' },
  { id: 'resistance_bands', label: 'Resistance Bands' },
  { id: 'pull_up_bar', label: 'Pull-Up Bar' },
  { id: 'full_gym', label: 'Full Gym' },
];

const SESSION_LENGTH_OPTIONS = [20, 30, 45, 60, 75];

const SAFETY_FLAG_OPTIONS: Array<{ id: SafetyFlag; label: string; detail: string }> = [
  { id: 'injury', label: 'Injury or joint limit', detail: 'Pain, past injury, or restricted movement' },
  { id: 'medical_condition', label: 'Medical condition', detail: 'Heart, blood pressure, respiratory, or other condition' },
  { id: 'pregnancy', label: 'Pregnancy', detail: 'Currently pregnant or recently postpartum' },
];

const TOTAL_QUESTIONS = 11;
const SUMMARY_STEP = TOTAL_QUESTIONS + 1;

function labelForDailyActivity(id: DailyActivityLevel): string {
  return DAILY_ACTIVITY_OPTIONS.find((o) => o.id === id)?.label ?? id;
}

function labelForLocation(id: TrainingLocation): string {
  return LOCATION_OPTIONS.find((o) => o.id === id)?.label ?? id;
}

function labelForEquipment(list: EquipmentType[]): string {
  return list
    .map((id) => EQUIPMENT_OPTIONS.find((e) => e.id === id)?.label ?? id)
    .join(', ');
}

function labelForAgeRange(id: AgeRange): string {
  return AGE_OPTIONS.find((a) => a.id === id)?.label ?? id;
}

export function OnboardingScreen() {
  const existingAnswers = useBraceStore((s) => s.profile.onboardingAnswers);
  const completeOnboarding = useBraceStore((s) => s.completeOnboarding);
  const deleteOnboardingAnswers = useBraceStore((s) => s.deleteOnboardingAnswers);

  const [step, setStep] = useState(existingAnswers ? SUMMARY_STEP : 0);
  const [returnToSummary, setReturnToSummary] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  // Answers state
  const [name, setName] = useState(existingAnswers?.name ?? '');
  const [nameError, setNameError] = useState('');
  const [mainGoal, setMainGoal] = useState<OnboardingGoalId>(
    existingAnswers?.mainGoal ?? 'build_muscle'
  );
  const [ageYearsInput, setAgeYearsInput] = useState(
    existingAnswers?.ageYears ? String(existingAnswers.ageYears) : ''
  );
  const [ageRange, setAgeRange] = useState<AgeRange>(
    existingAnswers?.ageRange ?? '25_34'
  );

  // Height & Weight (optional, supports cm/ft and kg/lb with strict numeric validation)
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('cm');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lb'>('kg');
  const [heightCm, setHeightCm] = useState<number | null>(existingAnswers?.heightCm ?? null);
  const [heightCmInput, setHeightCmInput] = useState(
    existingAnswers?.heightCm ? String(existingAnswers.heightCm) : ''
  );
  const [feetInput, setFeetInput] = useState(
    existingAnswers?.heightCm ? String(cmToFeetInches(existingAnswers.heightCm).feet) : ''
  );
  const [inchesInput, setInchesInput] = useState(
    existingAnswers?.heightCm ? String(cmToFeetInches(existingAnswers.heightCm).inches) : ''
  );
  const [heightError, setHeightError] = useState('');
  const [weightKg, setWeightKg] = useState<number | null>(existingAnswers?.weightKg ?? null);
  const [weightDisplayInput, setWeightDisplayInput] = useState(
    existingAnswers?.weightKg ? String(existingAnswers.weightKg) : ''
  );
  const [weightError, setWeightError] = useState('');

  const [dailyActivity, setDailyActivity] = useState<DailyActivityLevel>(
    existingAnswers?.dailyActivity ?? 'lightly_active'
  );
  const [experience, setExperience] = useState<ExperienceLevel>(
    existingAnswers?.experience ?? 'beginner'
  );
  const [trainingLocation, setTrainingLocation] = useState<TrainingLocation>(
    existingAnswers?.trainingLocation ?? 'gym'
  );
  const [equipment, setEquipment] = useState<EquipmentType[]>(
    existingAnswers?.equipment?.length ? existingAnswers.equipment : ['dumbbells', 'bodyweight']
  );
  const [daysPerWeek, setDaysPerWeek] = useState(existingAnswers?.daysPerWeek ?? 3);
  const [sessionMinutes, setSessionMinutes] = useState(existingAnswers?.sessionMinutes ?? 45);
  const [safetyFlags, setSafetyFlags] = useState<SafetyFlag[]>(
    existingAnswers?.safetyFlags ?? []
  );
  const [safetyNotes, setSafetyNotes] = useState(existingAnswers?.safetyNotes ?? '');

  const parsedAge = (() => {
    const n = Number(ageYearsInput);
    if (!ageYearsInput.trim() || Number.isNaN(n)) return null;
    return Math.min(100, Math.max(13, Math.round(n)));
  })();

  const resolvedAgeRange = ageYearsToRange(parsedAge, ageRange);

  const currentAnswers: OnboardingAnswers = {
    name: name.trim() || 'Athlete',
    mainGoal,
    ageYears: parsedAge,
    ageRange: resolvedAgeRange,
    heightCm,
    weightKg,
    dailyActivity,
    experience,
    trainingLocation,
    equipment,
    daysPerWeek,
    sessionMinutes,
    safetyFlags,
    safetyNotes: safetyNotes.trim(),
  };

  const generatedPlan = buildAtlasOnboardingPlan(currentAnswers);
  const displayName = name.trim() || 'there';

  const switchHeightUnit = (nextUnit: 'cm' | 'ft') => {
    if (nextUnit === heightUnit) return;
    setHeightUnit(nextUnit);
    setHeightError('');
    if (nextUnit === 'ft' && heightCm) {
      const fi = cmToFeetInches(heightCm);
      setFeetInput(String(fi.feet));
      setInchesInput(String(fi.inches));
    } else if (nextUnit === 'cm' && heightCm) {
      setHeightCmInput(String(heightCm));
    }
  };

  const switchWeightUnit = (nextUnit: 'kg' | 'lb') => {
    if (nextUnit === weightUnit) return;
    setWeightUnit(nextUnit);
    setWeightError('');
    if (weightKg !== null) {
      setWeightDisplayInput(
        nextUnit === 'lb' ? String(kgToLb(weightKg)) : String(weightKg)
      );
    } else {
      setWeightDisplayInput('');
    }
  };

  const handleHeightCmChange = (raw: string) => {
    const cleaned = sanitizeDigits(raw, 3);
    setHeightCmInput(cleaned);
    const check = validateHeightCm(cleaned);
    setHeightCm(check.valid ? check.valueCm : null);
    setHeightError(cleaned.length >= 3 || (cleaned.length > 0 && Number(cleaned) > HEIGHT_CM_MAX) ? check.error : '');
  };

  const handleFeetInchesChange = (ftRaw: string, inRaw: string) => {
    const cleanedFt = sanitizeDigits(ftRaw, 1);
    const cleanedIn = sanitizeDigits(inRaw, 2);
    setFeetInput(cleanedFt);
    setInchesInput(cleanedIn);
    const check = validateHeightFeetInches(cleanedFt, cleanedIn);
    setHeightCm(check.valid ? check.valueCm : null);
    setHeightError(check.valid ? '' : check.error);
  };

  const handleWeightChange = (raw: string) => {
    const cleaned = sanitizeDecimal(raw, 5);
    setWeightDisplayInput(cleaned);
    const check = validateWeight(cleaned, weightUnit);
    setWeightKg(check.valid ? check.valueKg : null);
    setWeightError(check.valid ? '' : cleaned.length >= 3 ? check.error : '');
  };

  const toggleEquipment = (id: EquipmentType) => {
    setEquipment((prev) => {
      if (id === 'bodyweight' && !prev.includes('bodyweight')) {
        return ['bodyweight'];
      }
      const withoutOnlyBody = prev.filter((e) => e !== 'bodyweight');
      if (prev.includes(id)) {
        const next = prev.filter((e) => e !== id);
        return next.length > 0 ? next : ['bodyweight'];
      }
      return [...withoutOnlyBody, id];
    });
  };

  const toggleSafetyFlag = (flag: SafetyFlag) => {
    setSafetyFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const goToEditQuestion = (questionStep: number) => {
    setReturnToSummary(true);
    setStep(questionStep);
  };

  const handleNext = () => {
    if (step === 1 && name.trim().length === 0) {
      setNameError('Enter what Atlas should call you.');
      return;
    }
    if (step === 4) {
      const hCheck =
        heightUnit === 'cm'
          ? validateHeightCm(heightCmInput)
          : validateHeightFeetInches(feetInput, inchesInput);
      const wCheck = validateWeight(weightDisplayInput, weightUnit);
      setHeightError(hCheck.valid ? '' : hCheck.error);
      setWeightError(wCheck.valid ? '' : wCheck.error);
      if (!hCheck.valid || !wCheck.valid) return;
      setHeightCm(hCheck.valueCm);
      setWeightKg(wCheck.valueKg);
    }
    setNameError('');
    if (returnToSummary) {
      setReturnToSummary(false);
      setStep(SUMMARY_STEP);
      return;
    }
    setStep((s) => Math.min(SUMMARY_STEP, s + 1));
  };

  const handleSkipHeightWeight = () => {
    setHeightCm(null);
    setHeightCmInput('');
    setWeightKg(null);
    setFeetInput('');
    setInchesInput('');
    setWeightDisplayInput('');
    setHeightError('');
    setWeightError('');
    if (returnToSummary) {
      setReturnToSummary(false);
      setStep(SUMMARY_STEP);
      return;
    }
    setStep((s) => Math.min(SUMMARY_STEP, s + 1));
  };

  const handleFinish = (openPlanDirectly: boolean) => {
    const safetySummary = formatSafetySummary(currentAnswers);
    completeOnboarding(
      {
        name: currentAnswers.name,
        goal: ONBOARDING_GOAL_TO_FITNESS_GOAL[currentAnswers.mainGoal],
        customGoalText: ONBOARDING_GOAL_LABEL[currentAnswers.mainGoal],
        experience: currentAnswers.experience,
        daysPerWeek: currentAnswers.daysPerWeek,
        equipment: currentAnswers.equipment,
        injuriesOrLimits: safetySummary,
        ageRange: currentAnswers.ageRange,
        heightCm: currentAnswers.heightCm ?? 175,
        weightKg: currentAnswers.weightKg ?? 74,
        onboardingAnswers: currentAnswers,
      },
      {
        openSplitId: openPlanDirectly ? generatedPlan.recommendedItemId : undefined,
        planSummary: `${generatedPlan.recommendedName} (${generatedPlan.scheduleSummary})`,
        safetyNotice: generatedPlan.safetyMessage,
      }
    );
  };

  const handleClearAnswers = () => {
    deleteOnboardingAnswers();
    setName('');
    setMainGoal('build_muscle');
    setAgeYearsInput('');
    setAgeRange('25_34');
    setHeightCm(null);
    setHeightCmInput('');
    setWeightKg(null);
    setFeetInput('');
    setInchesInput('');
    setWeightDisplayInput('');
    setHeightError('');
    setWeightError('');
    setDailyActivity('lightly_active');
    setExperience('beginner');
    setTrainingLocation('gym');
    setEquipment(['dumbbells', 'bodyweight']);
    setDaysPerWeek(3);
    setSessionMinutes(45);
    setSafetyFlags([]);
    setSafetyNotes('');
    setReturnToSummary(false);
    setStep(1);
  };

  const progressPct =
    step <= TOTAL_QUESTIONS ? Math.round((step / TOTAL_QUESTIONS) * 100) : 100;

  const heightWeightLabel = (() => {
    const parts: string[] = [];
    if (heightCm !== null) {
      if (heightUnit === 'ft') {
        const fi = cmToFeetInches(heightCm);
        parts.push(`${fi.feet} ft ${fi.inches} in`);
      } else {
        parts.push(`${heightCm} cm`);
      }
    }
    if (weightKg !== null) {
      parts.push(weightUnit === 'lb' ? `${kgToLb(weightKg)} lb` : `${weightKg} kg`);
    }
    return parts.length > 0 ? parts.join(' · ') : 'Skipped';
  })();

  const summaryRows: Array<{ stepNum: number; label: string; value: string }> = [
    { stepNum: 1, label: 'Name', value: currentAnswers.name },
    { stepNum: 2, label: 'Main goal', value: ONBOARDING_GOAL_LABEL[currentAnswers.mainGoal] },
    {
      stepNum: 3,
      label: 'Age',
      value: parsedAge ? `${parsedAge} (${labelForAgeRange(resolvedAgeRange)})` : labelForAgeRange(resolvedAgeRange),
    },
    { stepNum: 4, label: 'Height & weight', value: heightWeightLabel },
    { stepNum: 5, label: 'Daily activity', value: labelForDailyActivity(currentAnswers.dailyActivity) },
    {
      stepNum: 6,
      label: 'Experience',
      value: EXPERIENCE_OPTIONS.find((e) => e.id === currentAnswers.experience)?.label ?? currentAnswers.experience,
    },
    { stepNum: 7, label: 'Training location', value: labelForLocation(currentAnswers.trainingLocation) },
    { stepNum: 8, label: 'Equipment', value: labelForEquipment(currentAnswers.equipment) },
    { stepNum: 9, label: 'Days per week', value: `${currentAnswers.daysPerWeek} days` },
    { stepNum: 10, label: 'Session length', value: `${currentAnswers.sessionMinutes} min` },
    { stepNum: 11, label: 'Health & safety', value: formatSafetySummary(currentAnswers) },
  ];

  const primaryCtaLabel = returnToSummary ? 'Save & Back to Summary' : 'Continue';

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white flex flex-col items-center justify-center p-5 md:p-8 relative">
      <div className="fixed top-4 right-4 z-30 pt-safe">
        <ThemeSwitch />
      </div>
      <div className="w-full max-w-xl">
        {/* Progress indicator */}
        {step > 0 && (
          <div className="flex items-center justify-between gap-4 mb-6">
            <button
              type="button"
              onClick={() => {
                if (returnToSummary) {
                  setReturnToSummary(false);
                  setStep(SUMMARY_STEP);
                } else {
                  setStep((s) => Math.max(0, s - 1));
                }
              }}
              className="min-h-[44px] px-3 rounded-xl text-sm text-[#8A8886] hover:text-white flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <div className="h-1.5 flex-1 max-w-[240px] rounded-full bg-[#262523] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#3F8F77] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="text-xs text-[#8A8886] tabular-nums min-w-[48px] text-right">
              {step <= TOTAL_QUESTIONS ? `${step} / ${TOTAL_QUESTIONS}` : 'Summary'}
            </span>
          </div>
        )}

        <motion.div
          key={step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-[24px] bg-[#1C1B1A] p-7 md:p-10"
        >
          {/* Welcome */}
          {step === 0 && (
            <div className="space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#8A8886]">
                  Brace · Free Forever · No Login
                </p>
                <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white">
                  Train with structure. Build real momentum.
                </h1>
                <p className="text-base text-[#8A8886] leading-relaxed">
                  Meet Atlas, your personal fitness coach inside Brace. Answer a few quick questions—no account, email, or phone number required. Everything stays privately on your device.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="w-full min-h-[52px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors flex items-center justify-center gap-2"
                >
                  Start with Atlas
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Question 1 */}
          {step === 1 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleNext();
              }}
              className="space-y-6"
            >
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  Hi, I&apos;m Atlas. What should I call you?
                </h2>
                <p className="text-sm text-[#8A8886] mt-1">
                  No sign-up, email, or phone number needed. Saved only on this device.
                </p>
              </div>

              <div>
                <label htmlFor="onb-name" className="sr-only">
                  Your name
                </label>
                <input
                  id="onb-name"
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  placeholder="e.g. Jordan"
                  className="w-full min-h-[50px] px-4 rounded-2xl bg-[#0B0B0B] border border-white/10 text-white placeholder:text-[#8A8886]/60 text-sm focus:outline-none focus:border-[#3F8F77]"
                />
                {nameError && <p className="text-xs text-white mt-2">{nameError}</p>}
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
              >
                {primaryCtaLabel}
              </button>
            </form>
          )}

          {/* Question 2 */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  {displayName}, what&apos;s your main goal?
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {GOAL_OPTIONS.map((opt) => {
                  const selected = mainGoal === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMainGoal(opt.id)}
                      className={`min-h-[64px] p-4 rounded-2xl text-left flex items-center justify-between gap-3 transition-colors border ${
                        selected
                          ? 'bg-[#262523] border-[#3F8F77] text-white'
                          : 'bg-[#0B0B0B] border-transparent text-white hover:bg-[#141312]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold">{opt.label}</p>
                        <p className="text-xs text-[#8A8886] mt-0.5">{opt.detail}</p>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#3F8F77] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
              >
                {primaryCtaLabel}
              </button>
            </div>
          )}

          {/* Question 3 */}
          {step === 3 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleNext();
              }}
              className="space-y-6"
            >
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  How old are you?
                </h2>
                <p className="text-sm text-[#8A8886] mt-1">
                  Helps Atlas adapt loads, warm-ups, and recovery safely.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <input
                    id="onb-age-years"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={3}
                    value={ageYearsInput}
                    onChange={(e) => {
                      const cleaned = sanitizeDigits(e.target.value, 3);
                      setAgeYearsInput(cleaned);
                      const n = Number(cleaned);
                      if (cleaned.trim() && !Number.isNaN(n)) {
                        setAgeRange(ageYearsToRange(n, ageRange));
                      }
                    }}
                    placeholder="Enter age (optional)"
                    aria-label="Exact age in years"
                    className="flex-1 min-h-[50px] px-4 rounded-2xl bg-[#0B0B0B] border border-white/10 text-white placeholder:text-[#8A8886]/60 text-sm tabular-nums focus:outline-none focus:border-[#3F8F77]"
                  />
                  <span className="text-sm font-semibold text-[#8A8886]">years</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {AGE_OPTIONS.map((a) => {
                    const selected = resolvedAgeRange === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setAgeRange(a.id);
                          setAgeYearsInput('');
                        }}
                        className={`min-h-[48px] rounded-2xl text-sm font-semibold transition-colors border ${
                          selected
                            ? 'bg-[#262523] border-[#3F8F77] text-white'
                            : 'bg-[#0B0B0B] border-transparent text-[#8A8886] hover:text-white'
                        }`}
                      >
                        {a.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
              >
                {primaryCtaLabel}
              </button>
            </form>
          )}

          {/* Question 4 */}
          {step === 4 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleNext();
              }}
              className="space-y-6"
            >
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  Your height and weight?
                </h2>
                <p className="text-sm text-[#8A8886] mt-1">
                  Optional. Stored privately on your device.
                </p>
              </div>

              <div className="space-y-4">
                {/* Height */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#8A8886]">Height</label>
                    <div className="inline-flex rounded-xl bg-[#0B0B0B] p-0.5">
                      {(['cm', 'ft'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => switchHeightUnit(u)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                            heightUnit === u ? 'bg-[#3F8F77] text-white' : 'text-[#8A8886]'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>

                  {heightUnit === 'cm' ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-3">
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={3}
                          value={heightCmInput}
                          onChange={(e) => handleHeightCmChange(e.target.value)}
                          onPaste={(e) => {
                            e.preventDefault();
                            handleHeightCmChange(e.clipboardData.getData('text'));
                          }}
                          placeholder={`e.g. 175 (${HEIGHT_CM_MIN}–${HEIGHT_CM_MAX})`}
                          aria-label="Height in centimeters"
                          aria-invalid={Boolean(heightError)}
                          className={`flex-1 min-h-[48px] px-4 rounded-2xl bg-[#0B0B0B] border text-white placeholder:text-[#8A8886]/60 text-sm tabular-nums focus:outline-none ${
                            heightError ? 'border-amber-400 focus:border-amber-400' : 'border-white/10 focus:border-[#3F8F77]'
                          }`}
                        />
                        <span className="text-sm font-semibold text-[#8A8886] w-8">cm</span>
                      </div>
                      {heightError && (
                        <p role="alert" className="text-xs font-medium text-amber-400">
                          {heightError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={1}
                            value={feetInput}
                            onChange={(e) => handleFeetInchesChange(e.target.value, inchesInput)}
                            onPaste={(e) => {
                              e.preventDefault();
                              handleFeetInchesChange(e.clipboardData.getData('text'), inchesInput);
                            }}
                            placeholder="5 (3–8)"
                            aria-label="Height feet"
                            aria-invalid={Boolean(heightError)}
                            className={`w-full min-h-[48px] px-4 rounded-2xl bg-[#0B0B0B] border text-white placeholder:text-[#8A8886]/60 text-sm tabular-nums focus:outline-none ${
                              heightError ? 'border-amber-400 focus:border-amber-400' : 'border-white/10 focus:border-[#3F8F77]'
                            }`}
                          />
                          <span className="text-sm font-semibold text-[#8A8886]">ft</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={2}
                            value={inchesInput}
                            onChange={(e) => handleFeetInchesChange(feetInput, e.target.value)}
                            onPaste={(e) => {
                              e.preventDefault();
                              handleFeetInchesChange(feetInput, e.clipboardData.getData('text'));
                            }}
                            placeholder="9 (0–11)"
                            aria-label="Height inches"
                            aria-invalid={Boolean(heightError)}
                            className={`w-full min-h-[48px] px-4 rounded-2xl bg-[#0B0B0B] border text-white placeholder:text-[#8A8886]/60 text-sm tabular-nums focus:outline-none ${
                              heightError ? 'border-amber-400 focus:border-amber-400' : 'border-white/10 focus:border-[#3F8F77]'
                            }`}
                          />
                          <span className="text-sm font-semibold text-[#8A8886]">in</span>
                        </div>
                      </div>
                      {heightError && (
                        <p role="alert" className="text-xs font-medium text-amber-400">
                          {heightError}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Weight */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#8A8886]">Weight</label>
                    <div className="inline-flex rounded-xl bg-[#0B0B0B] p-0.5">
                      {(['kg', 'lb'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => switchWeightUnit(u)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                            weightUnit === u ? 'bg-[#3F8F77] text-white' : 'text-[#8A8886]'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-3">
                      <input
                        type="text"
                        inputMode="decimal"
                        maxLength={5}
                        value={weightDisplayInput}
                        onChange={(e) => handleWeightChange(e.target.value)}
                        onPaste={(e) => {
                          e.preventDefault();
                          handleWeightChange(e.clipboardData.getData('text'));
                        }}
                        placeholder={weightUnit === 'kg' ? 'e.g. 74 (30–250)' : 'e.g. 163 (66–550)'}
                        aria-label={`Weight in ${weightUnit}`}
                        aria-invalid={Boolean(weightError)}
                        className={`flex-1 min-h-[48px] px-4 rounded-2xl bg-[#0B0B0B] border text-white placeholder:text-[#8A8886]/60 text-sm tabular-nums focus:outline-none ${
                          weightError ? 'border-amber-400 focus:border-amber-400' : 'border-white/10 focus:border-[#3F8F77]'
                        }`}
                      />
                      <span className="text-sm font-semibold text-[#8A8886] w-8">{weightUnit}</span>
                    </div>
                    {weightError && (
                      <p role="alert" className="text-xs font-medium text-amber-400">
                        {weightError}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
                >
                  {primaryCtaLabel}
                </button>
                <button
                  type="button"
                  onClick={handleSkipHeightWeight}
                  className="w-full min-h-[44px] rounded-2xl bg-[#0B0B0B] text-[#8A8886] hover:text-white text-sm font-medium transition-colors"
                >
                  Skip for now
                </button>
              </div>
            </form>
          )}

          {/* Question 5 */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  How active is your normal day?
                </h2>
              </div>

              <div className="space-y-2.5">
                {DAILY_ACTIVITY_OPTIONS.map((opt) => {
                  const selected = dailyActivity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDailyActivity(opt.id)}
                      className={`w-full min-h-[58px] p-4 rounded-2xl text-left flex items-center justify-between gap-3 transition-colors border ${
                        selected
                          ? 'bg-[#262523] border-[#3F8F77] text-white'
                          : 'bg-[#0B0B0B] border-transparent text-white hover:bg-[#141312]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold">{opt.label}</p>
                        <p className="text-xs text-[#8A8886] mt-0.5">{opt.detail}</p>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#3F8F77] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
              >
                {primaryCtaLabel}
              </button>
            </div>
          )}

          {/* Question 6 */}
          {step === 6 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  How much training have you done?
                </h2>
              </div>

              <div className="space-y-2.5">
                {EXPERIENCE_OPTIONS.map((opt) => {
                  const selected = experience === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExperience(opt.id)}
                      className={`w-full p-4 rounded-2xl text-left flex items-center justify-between gap-3 transition-colors border ${
                        selected
                          ? 'bg-[#262523] border-[#3F8F77] text-white'
                          : 'bg-[#0B0B0B] border-transparent text-white hover:bg-[#141312]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold">{opt.label}</p>
                        <p className="text-xs text-[#8A8886] mt-0.5">{opt.detail}</p>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#3F8F77] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
              >
                {primaryCtaLabel}
              </button>
            </div>
          )}

          {/* Question 7 */}
          {step === 7 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  Where will you train?
                </h2>
              </div>

              <div className="space-y-2.5">
                {LOCATION_OPTIONS.map((opt) => {
                  const selected = trainingLocation === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setTrainingLocation(opt.id);
                        if (opt.id === 'gym' && equipment.length === 1 && equipment[0] === 'bodyweight') {
                          setEquipment(['full_gym', 'barbell', 'dumbbells']);
                        }
                      }}
                      className={`w-full p-4 rounded-2xl text-left flex items-center justify-between gap-3 transition-colors border ${
                        selected
                          ? 'bg-[#262523] border-[#3F8F77] text-white'
                          : 'bg-[#0B0B0B] border-transparent text-white hover:bg-[#141312]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold">{opt.label}</p>
                        <p className="text-xs text-[#8A8886] mt-0.5">{opt.detail}</p>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#3F8F77] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
              >
                {primaryCtaLabel}
              </button>
            </div>
          )}

          {/* Question 8 */}
          {step === 8 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  What equipment do you have?
                </h2>
                <p className="text-sm text-[#8A8886] mt-1">
                  Tap everything available to you.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {EQUIPMENT_OPTIONS.map((eq) => {
                  const active = equipment.includes(eq.id);
                  return (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => toggleEquipment(eq.id)}
                      className={`min-h-[46px] px-4 py-2 rounded-2xl text-sm font-semibold transition-colors border ${
                        active
                          ? 'bg-[#262523] border-[#3F8F77] text-white'
                          : 'bg-[#0B0B0B] border-transparent text-[#8A8886] hover:text-white'
                      }`}
                    >
                      {eq.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
              >
                {primaryCtaLabel}
              </button>
            </div>
          )}

          {/* Question 9 */}
          {step === 9 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  How many days a week can you train?
                </h2>
              </div>

              <div className="grid grid-cols-5 gap-2.5">
                {[2, 3, 4, 5, 6].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDaysPerWeek(d)}
                    className={`min-h-[58px] rounded-2xl text-base font-bold tabular-nums transition-colors border ${
                      daysPerWeek === d
                        ? 'bg-[#262523] border-[#3F8F77] text-white'
                        : 'bg-[#0B0B0B] border-transparent text-[#8A8886] hover:text-white'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
              >
                {primaryCtaLabel}
              </button>
            </div>
          )}

          {/* Question 10 */}
          {step === 10 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  How long can each session be?
                </h2>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {SESSION_LENGTH_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setSessionMinutes(mins)}
                    className={`min-h-[56px] rounded-2xl text-sm font-bold tabular-nums transition-colors border ${
                      sessionMinutes === mins
                        ? 'bg-[#262523] border-[#3F8F77] text-white'
                        : 'bg-[#0B0B0B] border-transparent text-[#8A8886] hover:text-white'
                    }`}
                  >
                    {mins === 75 ? '75+ m' : `${mins} m`}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
              >
                {primaryCtaLabel}
              </button>
            </div>
          )}

          {/* Question 11 */}
          {step === 11 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleNext();
              }}
              className="space-y-6"
            >
              <div>
                <p className="text-xs font-semibold text-[#3F8F77] mb-1.5">Atlas</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                  Any injuries, medical conditions or pregnancy I should know about?
                </h2>
                <p className="text-sm text-[#8A8886] mt-1">
                  Optional. Helps Atlas keep your plan safe and cautious.
                </p>
              </div>

              <div className="space-y-2.5">
                {SAFETY_FLAG_OPTIONS.map((opt) => {
                  const selected = safetyFlags.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleSafetyFlag(opt.id)}
                      className={`w-full p-4 rounded-2xl text-left flex items-center justify-between gap-3 transition-colors border ${
                        selected
                          ? 'bg-[#262523] border-[#3F8F77] text-white'
                          : 'bg-[#0B0B0B] border-transparent text-white hover:bg-[#141312]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold">{opt.label}</p>
                        <p className="text-xs text-[#8A8886] mt-0.5">{opt.detail}</p>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#3F8F77] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div>
                <label htmlFor="onb-safety-notes" className="sr-only">
                  Optional details
                </label>
                <input
                  id="onb-safety-notes"
                  type="text"
                  value={safetyNotes}
                  onChange={(e) => setSafetyNotes(e.target.value)}
                  placeholder="Optional details (e.g. left knee pain, asthma)"
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-[#0B0B0B] border border-white/10 text-white placeholder:text-[#8A8886]/60 text-sm focus:outline-none focus:border-[#3F8F77]"
                />
              </div>

              {(safetyFlags.length > 0 || (safetyNotes.trim() && safetyNotes.trim().toLowerCase() !== 'none')) && (
                <div className="rounded-2xl bg-[#0B0B0B] border border-amber-500/40 p-3.5 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-white/90 leading-relaxed">
                    Please check with a doctor or qualified clinician before starting a new workout plan.
                  </p>
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-2xl bg-white text-[#0B0B0B] text-sm font-bold hover:bg-white/90 transition-colors"
              >
                {returnToSummary
                  ? 'Save & Back to Summary'
                  : safetyFlags.length > 0 || safetyNotes.trim()
                    ? 'Review Summary'
                    : 'None / Review Summary'}
              </button>
            </form>
          )}

          {/* Editable Summary & Built Workout Plan */}
          {step === SUMMARY_STEP && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#3F8F77]">Atlas Plan Ready</p>
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight mt-1">
                  Here&apos;s your summary, {currentAnswers.name}.
                </h2>
                <p className="text-sm text-[#8A8886] mt-1">
                  Tap Edit on any answer to update it. Everything stays on your device.
                </p>
              </div>

              {/* Safety Banner when applicable */}
              {generatedPlan.requiresDoctorClearance && generatedPlan.safetyMessage && (
                <div className="rounded-2xl bg-[#0B0B0B] border border-amber-500/45 p-4 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-amber-300 uppercase tracking-wide">
                      Medical Check Recommended
                    </p>
                    <p className="text-xs text-white/90 leading-relaxed mt-1">
                      {generatedPlan.safetyMessage}
                    </p>
                  </div>
                </div>
              )}

              {/* Built Workout Plan Card */}
              <div className="rounded-2xl bg-[#0B0B0B] overflow-hidden border border-[#3F8F77]/40">
                <div className="relative h-36 w-full">
                  <img
                    src={generatedPlan.image}
                    alt={generatedPlan.recommendedName}
                    loading="eager"
                    decoding="sync"
                    className="w-full h-full object-cover object-[50%_20%]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0B] via-[#0B0B0B]/40 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#3F8F77]">
                      Built For You by Atlas
                    </p>
                    <h3 className="text-lg font-extrabold text-white leading-tight">
                      {generatedPlan.recommendedName}
                    </h3>
                  </div>
                </div>
                <div className="p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-white">
                    {generatedPlan.scheduleSummary}
                  </p>
                  <p className="text-xs text-[#8A8886]">{generatedPlan.intensityGuidance}</p>
                  <p className="text-xs text-[#8A8886]">{generatedPlan.volumeGuidance}</p>
                  {generatedPlan.adaptations.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      {generatedPlan.adaptations.map((note) => (
                        <p key={note} className="text-xs text-white/90 flex items-start gap-2">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#3F8F77] shrink-0 mt-0.5" />
                          <span>{note}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Editable Answers List */}
              <div className="space-y-2">
                {summaryRows.map((row) => (
                  <div
                    key={row.stepNum}
                    className="rounded-2xl bg-[#0B0B0B] px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#8A8886]">{row.label}</p>
                      <p className="text-sm font-semibold text-white truncate mt-0.5">
                        {row.value}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToEditQuestion(row.stepNum)}
                      aria-label={`Edit ${row.label}`}
                      className="min-h-[34px] px-3 rounded-xl bg-[#1C1B1A] hover:bg-[#262523] text-xs font-semibold text-white flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleFinish(true)}
                  className="w-full min-h-[50px] rounded-2xl bg-[#3F8F77] hover:bg-[#367c67] text-white text-sm font-bold transition-colors flex items-center justify-center gap-2"
                >
                  Open My Workout Plan
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleFinish(false)}
                    className="min-h-[44px] rounded-2xl bg-[#262523] hover:bg-[#302E2B] text-white text-xs font-semibold transition-colors"
                  >
                    Go to Home
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAnswers}
                    className="min-h-[44px] rounded-2xl bg-[#0B0B0B] hover:bg-[#262523] text-[#8A8886] hover:text-white text-xs font-semibold transition-colors"
                  >
                    Delete Answers
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
