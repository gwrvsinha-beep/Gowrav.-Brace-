export type FitnessGoal =
  | 'build_strength'
  | 'lose_fat'
  | 'improve_endurance'
  | 'mobility_recovery'
  | 'stay_consistent';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export type EquipmentType =
  | 'bodyweight'
  | 'dumbbells'
  | 'barbell'
  | 'kettlebells'
  | 'resistance_bands'
  | 'pull_up_bar'
  | 'full_gym';

export type AgeRange = 'under_18' | '18_24' | '25_34' | '35_44' | '45_54' | '55_plus';

export type UnitsSystem = 'metric' | 'imperial';

export type AtlasPersonality = 'Balanced' | 'Tough' | 'Gentle';

export type HabitCategory =
  | 'Health & Fitness'
  | 'Nutrition'
  | 'Sleep & Recovery'
  | 'Mobility'
  | 'Mindset';

export type HabitDifficulty = 'easy' | 'medium' | 'hard';

export type WorkoutCategory = 'Strength' | 'Cardio' | 'Mobility' | 'HIIT' | 'Home';

export type MainTab = 'home' | 'workouts' | 'atlas' | 'progress' | 'profile';

export type SubView = 'none' | 'habits' | 'levels' | 'split_detail' | 'workout_session';

export type OnboardingGoalId =
  | 'lose_fat'
  | 'build_muscle'
  | 'get_stronger'
  | 'improve_fitness'
  | 'stay_healthy';

export type DailyActivityLevel =
  | 'mostly_sitting'
  | 'lightly_active'
  | 'on_feet_often'
  | 'very_physical';

export type TrainingLocation = 'gym' | 'home' | 'outdoors';

export type SafetyFlag = 'injury' | 'medical_condition' | 'pregnancy';

export interface OnboardingAnswers {
  name: string;
  mainGoal: OnboardingGoalId;
  ageYears: number | null;
  ageRange: AgeRange;
  heightCm: number | null;
  weightKg: number | null;
  dailyActivity: DailyActivityLevel;
  experience: ExperienceLevel;
  trainingLocation: TrainingLocation;
  equipment: EquipmentType[];
  daysPerWeek: number;
  sessionMinutes: number;
  safetyFlags: SafetyFlag[];
  safetyNotes: string;
}

export interface UserProfile {
  name: string;
  avatarInitials: string;
  goal: FitnessGoal;
  customGoalText: string; // Free-form goal typed by the user
  experience: ExperienceLevel;
  daysPerWeek: number;
  equipment: EquipmentType[];
  injuriesOrLimits: string;
  ageRange: AgeRange;
  heightCm: number;
  weightKg: number;
  weeklyWorkoutTarget: number;
  onboardingCompleted: boolean;
  joinedDate: string; // YYYY-MM-DD local
  onboardingAnswers?: OnboardingAnswers;
}

export interface Habit {
  id: string;
  title: string;
  category: HabitCategory;
  difficulty: HabitDifficulty;
  trigger: string; // e.g. "after breakfast"
  source: 'atlas' | 'custom';
  accepted: boolean;
  completedDates: string[]; // YYYY-MM-DD local dates
  createdAt: string;
  isDailyRotated?: boolean;
  rotationDateKey?: string; // YYYY-MM-DD when Atlas generated it
}

export interface WorkoutExercise {
  id: string;
  name: string;
  targetSets: number;
  targetReps: string; // e.g. "8-12" or "45s"
  restSeconds: number;
  suggestedWeightKg?: number;
  cue: string;
}

export interface Workout {
  id: string;
  title: string;
  category: WorkoutCategory;
  durationMinutes: number;
  difficulty: ExperienceLevel;
  equipmentRequired: EquipmentType[];
  focusArea: string;
  warmup: string;
  cooldown: string;
  exercises: WorkoutExercise[];
  isCustomAtlasPlan?: boolean;
}

export interface LoggedSet {
  setNumber: number;
  weightKg: number;
  reps: number;
  rpe: number; // 1 - 10
  completed: boolean;
}

export interface LoggedExercise {
  exerciseId: string;
  name: string;
  sets: LoggedSet[];
  totalVolumeKg: number;
  peakRpe: number;
}

export interface PowerMilestoneHit {
  type: 'rpe_pb' | 'volume_pb';
  exerciseId?: string;
  label: string;
  previousBest: number;
  newBest: number;
  xpBonus: number;
}

export interface WorkoutSessionLog {
  id: string;
  workoutId: string;
  workoutTitle: string;
  category: WorkoutCategory;
  dateKey: string; // YYYY-MM-DD local
  completedAt: string; // ISO
  durationMinutes: number;
  totalVolumeKg: number;
  peakRpe: number;
  exercises: LoggedExercise[];
  baseXpAwarded: number;
  powerMilestoneXpAwarded: number;
  powerMilestones: PowerMilestoneHit[];
}

export interface PersonalBests {
  maxSessionVolumeKg: number;
  maxSessionRpe: number;
  exerciseMaxVolumeKg: Record<string, number>;
  exerciseMaxRpe: Record<string, number>;
}

export type XpEventType =
  | 'habit'
  | 'workout'
  | 'all_daily_habits'
  | 'streak_milestone'
  | 'weekly_goal'
  | 'power_milestone';

export interface XpEvent {
  id: string;
  type: XpEventType;
  amount: number;
  label: string;
  timestamp: string; // ISO
  dateKey: string; // YYYY-MM-DD local
  referenceId?: string;
}

export type LevelId =
  | 'recruit'
  | 'guardian'
  | 'sentinel'
  | 'reaper'
  | 'warlord'
  | 'champion'
  | 'immortal';

export interface LevelDefinition {
  level: number;
  id: LevelId;
  name: string;
  minXp: number;
  badgePath: string;
  description: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'atlas';
  content: string;
  timestamp: string;
  status?: 'sent' | 'streaming' | 'failed';
  failedPrompt?: string;
}

export interface AppSettings {
  units: UnitsSystem;
  atlasPersonality: AtlasPersonality;
  simulateAtlasError: boolean;
  soundEffectsEnabled?: boolean;
}

export interface ActiveSessionSet {
  setNumber: number;
  weightKg: string;
  reps: string;
  logged: boolean;
  loggedAt?: string;
}

export interface ActiveSessionExercise {
  slotId: string;
  exerciseId: string;
  name: string;
  originalName: string;
  musclesWorked: string;
  equipment: string;
  targetSets: number;
  repRange: string;
  restLabel: string;
  restSeconds: number;
  formTips: string;
  sets: ActiveSessionSet[];
}

export interface ActiveWorkoutSession {
  sessionKey: string;
  splitId: string;
  splitName: string;
  splitImage: string;
  dayId: string;
  dayLabel: string;
  dayTitle: string;
  focus: string;
  warmup: string;
  estimatedMinutes: number;
  xpReward: number;
  startedAt: number;
  pausedElapsedSec: number;
  isPaused: boolean;
  restEndAt: number | null;
  restDurationSec: number;
  exercises: ActiveSessionExercise[];
  updatedAt: string;
}

export interface SavedDayExerciseLog {
  exerciseId: string;
  name: string;
  musclesWorked: string;
  equipment: string;
  sets: ActiveSessionSet[];
  updatedAt: string;
}
