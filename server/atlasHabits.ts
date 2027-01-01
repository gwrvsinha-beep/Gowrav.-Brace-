import { GoogleGenAI } from '@google/genai';

export type AllowedHabitCategory =
  | 'Health & Fitness'
  | 'Nutrition'
  | 'Sleep & Recovery'
  | 'Mobility'
  | 'Mindset';

export type AllowedHabitDifficulty = 'easy' | 'medium' | 'hard';

export interface GeneratedAiHabit {
  title: string;
  category: AllowedHabitCategory;
  difficulty: AllowedHabitDifficulty;
  trigger: string;
}

export interface AtlasHabitsRequestBody {
  goal?: unknown;
  customGoalText?: unknown;
  experience?: unknown;
  daysPerWeek?: unknown;
  ageRange?: unknown;
  injuriesOrLimits?: unknown;
  equipment?: unknown;
  previousHabitTitles?: unknown;
  dateKey?: unknown;
  rotationIndex?: unknown;
  simulateError?: unknown;
}

export interface AtlasHabitsResponse {
  status: number;
  body:
    | { habits: GeneratedAiHabit[]; model: string; dateKey: string }
    | { error: string; code?: string };
}

export const HABITS_MODEL = 'gemini-3.5-flash-lite';
export const HABITS_FALLBACK_MODEL = 'gemini-helium';
const MODEL_CHAIN = [HABITS_MODEL, HABITS_FALLBACK_MODEL] as const;

const ALLOWED_CATEGORIES: AllowedHabitCategory[] = [
  'Health & Fitness',
  'Nutrition',
  'Sleep & Recovery',
  'Mobility',
  'Mindset',
];

const ALLOWED_DIFFICULTIES: AllowedHabitDifficulty[] = ['easy', 'medium', 'hard'];

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw Object.assign(
      new Error('AI habit service is not configured on the server (missing GEMINI_API_KEY).'),
      { httpStatus: 503, code: 'MISSING_API_KEY' }
    );
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

function isRetryableTransientError(err: unknown): boolean {
  const anyErr = err as { status?: number; code?: string; message?: string };
  const msg = typeof anyErr?.message === 'string' ? anyErr.message : '';
  return (
    anyErr?.code === 'service_unavailable' ||
    anyErr?.status === 503 ||
    anyErr?.status === 500 ||
    anyErr?.status === 504 ||
    /high demand|service_unavailable|temporarily unavailable|overloaded|stream_error/i.test(msg)
  );
}

function mapUpstreamError(err: unknown): { status: number; message: string; code: string } {
  const anyErr = err as { status?: number; httpStatus?: number; message?: string; code?: string };
  const status = anyErr?.httpStatus ?? anyErr?.status;
  const rawMsg = typeof anyErr?.message === 'string' ? anyErr.message : '';

  if (anyErr?.code === 'MISSING_API_KEY') {
    return { status: 503, message: rawMsg, code: 'MISSING_API_KEY' };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMsg)) {
    return {
      status: 429,
      message: 'Atlas AI is busy right now due to rate limits. Please wait a moment and tap Retry.',
      code: 'RATE_LIMITED',
    };
  }
  if (status === 401 || status === 403 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMsg)) {
    return {
      status: 502,
      message: 'Atlas AI could not authenticate. Please check the server API key configuration.',
      code: 'AUTH_ERROR',
    };
  }
  return {
    status: 502,
    message: 'Could not generate new AI habits right now. Please tap Retry.',
    code: 'UPSTREAM_ERROR',
  };
}

function cleanString(value: unknown, maxLen: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function normalizeCategory(raw: unknown): AllowedHabitCategory {
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase();
    const match = ALLOWED_CATEGORIES.find((c) => c.toLowerCase() === trimmed);
    if (match) return match;
    if (trimmed.includes('nutri') || trimmed.includes('protein') || trimmed.includes('hydrat')) {
      return 'Nutrition';
    }
    if (trimmed.includes('sleep') || trimmed.includes('recover')) {
      return 'Sleep & Recovery';
    }
    if (trimmed.includes('mobil') || trimmed.includes('stretch')) {
      return 'Mobility';
    }
    if (trimmed.includes('mind') || trimmed.includes('focus') || trimmed.includes('plan')) {
      return 'Mindset';
    }
  }
  return 'Health & Fitness';
}

function normalizeDifficulty(raw: unknown, experience: string): AllowedHabitDifficulty {
  if (typeof raw === 'string') {
    const lower = raw.trim().toLowerCase();
    if (ALLOWED_DIFFICULTIES.includes(lower as AllowedHabitDifficulty)) {
      if (experience === 'beginner' && lower === 'hard') return 'medium';
      return lower as AllowedHabitDifficulty;
    }
  }
  return 'medium';
}

const HABITS_SYSTEM_INSTRUCTION = [
  'You are Atlas, the fitness and daily-habit coach inside Brace.',
  'Generate EXACTLY 5 concrete, high-impact, bite-sized daily habits designed to help the user reach their goal faster today.',
  'Rules:',
  '- Every habit must be actionable TODAY in 2–25 minutes and clearly measurable (include numbers/reps/duration when natural).',
  '- Anchor each habit to a distinct everyday trigger (e.g. "upon waking", "after morning coffee", "after breakfast", "midday break", "after lunch", "post-workout", "after dinner", "before bed").',
  '- Spread the 5 habits across the day and across categories (training/movement, recovery/sleep, mobility, hydration/protein, mindset/prep) for faster, sustainable progress.',
  '- Do NOT repeat or slightly reword any habit listed in [AVOID].',
  '- Keep each title crisp and punchy (4–10 words max).',
  '- Safety: respect any injuries, medical conditions, pregnancy, or age limits. Never give extreme calorie targets, crash diets, or risky exercises. For under-18, pregnancy, or medical conditions, avoid calorie/weight restriction habits completely.',
  '- Output valid JSON matching the schema only.',
].join('\n');

const HABITS_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    habits: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          category: {
            type: 'string',
            enum: ALLOWED_CATEGORIES,
          },
          difficulty: {
            type: 'string',
            enum: ALLOWED_DIFFICULTIES,
          },
          trigger: { type: 'string' },
        },
        required: ['title', 'category', 'difficulty', 'trigger'],
      },
    },
  },
  required: ['habits'],
};

function sanitizeGeneratedHabits(
  parsed: unknown,
  experience: string,
  previousSet: Set<string>
): GeneratedAiHabit[] {
  const rawList =
    parsed && typeof parsed === 'object' && Array.isArray((parsed as { habits?: unknown }).habits)
      ? (parsed as { habits: unknown[] }).habits
      : [];

  const seen = new Set<string>();
  const result: GeneratedAiHabit[] = [];

  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const title = cleanString(item.title, 90);
    if (!title || title.length < 4) continue;
    const key = title.toLowerCase();
    if (seen.has(key) || previousSet.has(key)) continue;

    seen.add(key);
    result.push({
      title,
      category: normalizeCategory(item.category),
      difficulty: normalizeDifficulty(item.difficulty, experience),
      trigger: cleanString(item.trigger, 40) || 'after breakfast',
    });
    if (result.length >= 5) break;
  }

  return result;
}

export async function processAtlasHabits(
  payload: AtlasHabitsRequestBody
): Promise<AtlasHabitsResponse> {
  if (payload?.simulateError === true) {
    return {
      status: 503,
      body: {
        error: 'Simulated connection failure while generating daily habits. Tap Retry.',
        code: 'SIMULATED_ERROR',
      },
    };
  }

  const goal = cleanString(payload?.goal, 60) || 'stay_consistent';
  const customGoalText = cleanString(payload?.customGoalText, 240);
  const experience = cleanString(payload?.experience, 30) || 'beginner';
  const daysPerWeek =
    typeof payload?.daysPerWeek === 'number' && Number.isFinite(payload.daysPerWeek)
      ? Math.max(1, Math.min(7, Math.round(payload.daysPerWeek)))
      : 3;
  const ageRange = cleanString(payload?.ageRange, 30) || '25_34';
  const injuriesOrLimits = cleanString(payload?.injuriesOrLimits, 240) || 'None';
  const dateKey = cleanString(payload?.dateKey, 20) || new Date().toISOString().slice(0, 10);
  const rotationIndex =
    typeof payload?.rotationIndex === 'number' && Number.isFinite(payload.rotationIndex)
      ? Math.max(0, Math.round(payload.rotationIndex))
      : 0;
  const equipment = Array.isArray(payload?.equipment)
    ? payload.equipment
        .filter((e): e is string => typeof e === 'string')
        .map((e) => e.trim())
        .filter(Boolean)
        .slice(0, 8)
    : [];
  const previousHabitTitles = Array.isArray(payload?.previousHabitTitles)
    ? payload.previousHabitTitles
        .filter((t): t is string => typeof t === 'string')
        .map((t) => t.trim().slice(0, 90))
        .filter(Boolean)
        .slice(0, 15)
    : [];

  const previousSet = new Set(previousHabitTitles.map((t) => t.toLowerCase()));

  const promptParts = [
    `Date: ${dateKey} (set #${rotationIndex + 1})`,
    `Primary goal key: ${goal}`,
    customGoalText ? `User's exact goal: "${customGoalText}"` : 'User goal: Build consistent daily fitness momentum',
    `Experience level: ${experience}`,
    `Training days per week: ${daysPerWeek}`,
    `Age range: ${ageRange}`,
    `Injuries / limits / health flags: ${injuriesOrLimits}`,
    equipment.length > 0 ? `Available equipment: ${equipment.join(', ')}` : 'Available equipment: bodyweight or basic gym',
  ];

  if (previousHabitTitles.length > 0) {
    promptParts.push(
      `[AVOID]\n${previousHabitTitles.map((t) => `- ${t}`).join('\n')}`
    );
  }

  promptParts.push('Return 5 fresh, practical, goal-accelerating daily habits for today.');

  const input = promptParts.join('\n');

  let ai: GoogleGenAI;
  try {
    ai = getGenAIClient();
  } catch (err) {
    const mapped = mapUpstreamError(err);
    return { status: mapped.status, body: { error: mapped.message, code: mapped.code } };
  }

  let lastErr: unknown = null;
  for (let i = 0; i < MODEL_CHAIN.length; i++) {
    const model = MODEL_CHAIN[i];
    try {
      const interaction = await ai.interactions.create({
        model,
        input,
        system_instruction: HABITS_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: HABITS_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = (interaction.output_text ?? '').trim();
      if (!rawText) {
        throw Object.assign(new Error('Atlas returned an empty habit set.'), {
          code: 'EMPTY_OUTPUT',
        });
      }

      const parsed = JSON.parse(rawText);
      const habits = sanitizeGeneratedHabits(parsed, experience, previousSet);
      if (habits.length < 3) {
        throw Object.assign(new Error('Atlas returned fewer than 3 valid habits.'), {
          code: 'INVALID_OUTPUT',
        });
      }

      return {
        status: 200,
        body: { habits, model, dateKey },
      };
    } catch (err) {
      lastErr = err;
      if (i < MODEL_CHAIN.length - 1 && isRetryableTransientError(err)) {
        continue;
      }
      break;
    }
  }

  const mapped = mapUpstreamError(lastErr);
  console.error('[Atlas Habits AI error]', mapped.code, lastErr instanceof Error ? lastErr.message : lastErr);
  return {
    status: mapped.status,
    body: { error: mapped.message, code: mapped.code },
  };
}
