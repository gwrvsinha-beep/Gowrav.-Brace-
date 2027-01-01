export type SplitGoal =
  | 'Strength'
  | 'Muscle Gain'
  | 'Power'
  | 'Fat Loss & Conditioning'
  | 'Athletic Performance'
  | 'Mobility & Core'
  | 'Hybrid';

export type SplitLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'All Levels';

export type SplitEquipment =
  | 'Full Gym'
  | 'Barbell & Rack'
  | 'Dumbbells'
  | 'Bodyweight'
  | 'Minimal Equipment'
  | 'Field / Track'
  | 'Pool + Gym';

export type AthleteSeason = 'off_season' | 'pre_season' | 'in_season';

export type ExerciseFocus =
  | 'Strength'
  | 'Hypertrophy'
  | 'Power'
  | 'Agility'
  | 'Core'
  | 'Injury Prevention'
  | 'Conditioning'
  | 'Skill';

export interface SplitExercise {
  id: string;
  name: string;
  focus?: ExerciseFocus;
  sets: string;
  reps: string;
  rest: string;
  intensity?: string;
  musclesWorked: string;
  equipment: string;
  formTips: string;
  commonMistakes: string;
  easierOption: string;
  harderOption: string;
}

export interface SplitDay {
  id: string;
  dayLabel: string;
  title: string;
  focus: string;
  estimatedMinutes: number;
  warmup: string;
  exercises: SplitExercise[];
}

export interface WeeklyScheduleSlot {
  day: string;
  session: string;
  isRest?: boolean;
}

export interface SplitScheduleOption {
  daysPerWeek: number;
  label: string;
  recommendedFor?: string;
  note: string;
  weeklySchedule: WeeklyScheduleSlot[];
  days: SplitDay[];
}

export interface WorkoutSplit {
  id: string;
  kind: 'split';
  name: string;
  subtitle: string;
  image: string;
  daysPerWeek: number;
  scheduleOptions?: SplitScheduleOption[];
  level: SplitLevel;
  goal: SplitGoal;
  equipment: SplitEquipment[];
  muscleFrequency: string;
  weeklySchedule: WeeklyScheduleSlot[];
  trainingRuleNote: string;
  days: SplitDay[];
}

export interface AthletePhasePlan {
  season: AthleteSeason;
  label: string;
  durationHint: string;
  objective: string;
  weeklySchedule: WeeklyScheduleSlot[];
  keyFocusPillars: {
    strength: string;
    power: string;
    agility: string;
    core: string;
    injuryPrevention: string;
  };
  days: SplitDay[];
}

export interface AthleteProgram {
  id: string;
  kind: 'sport';
  name: string;
  subtitle: string;
  image: string;
  daysPerWeek: number;
  level: SplitLevel;
  goal: SplitGoal;
  equipment: SplitEquipment[];
  weeklySchedule: WeeklyScheduleSlot[];
  trainingRuleNote: string;
  phases: Record<AthleteSeason, AthletePhasePlan>;
}

export interface TrainingRule {
  id: string;
  title: string;
  metric: string;
  summary: string;
}

export type CatalogItem = WorkoutSplit | AthleteProgram;
