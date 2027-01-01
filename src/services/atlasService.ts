import { buildCompactAtlasContext, type AtlasContextInput } from '../atlas/systemPrompt';
import type {
  AtlasPersonality,
  ChatMessage,
  Habit,
  HabitCategory,
  HabitDifficulty,
  LevelDefinition,
  UserProfile,
} from '../types';
import { toLocalDateKey } from '../utils/xp';

export interface AtlasHistoryPayloadItem {
  role: 'user' | 'atlas';
  content: string;
}

export interface AtlasRequestPayload {
  contextBlock: string;
  recentHistory: AtlasHistoryPayloadItem[];
  userMessage: string;
  personality: AtlasPersonality;
  stream?: boolean;
  simulateError?: boolean;
}

export interface AtlasResponse {
  reply: string;
  model?: string;
  payloadSent: AtlasRequestPayload;
}

export interface AtlasServiceContract {
  sendMessage(params: {
    userMessage: string;
    contextInput: AtlasContextInput;
    simulateError?: boolean;
    onDelta?: (fullTextSoFar: string) => void;
  }): Promise<AtlasResponse>;
  generateAiDailyHabits(params: {
    profile: Pick<
      UserProfile,
      'goal' | 'customGoalText' | 'experience' | 'daysPerWeek' | 'ageRange' | 'injuriesOrLimits' | 'equipment'
    >;
    dateKey: string;
    rotationIndex: number;
    previousHabitTitles: string[];
    simulateError?: boolean;
  }): Promise<{ habits: Habit[]; model?: string }>;
  getQuickTip(contextInput: Omit<AtlasContextInput, 'fullChatHistory'>): string;
  getLevelUpMessage(newLevel: LevelDefinition, userName: string, personality: AtlasPersonality): string;
  getStreakMilestoneMessage(streakDays: number, userName: string): string;
}

const MAX_RECENT_HISTORY = 6;
const MAX_HISTORY_CHARS = 500;

function sanitizeHistoryForApi(history: ChatMessage[]): AtlasHistoryPayloadItem[] {
  return history
    .filter((m) => m.status !== 'failed' && m.status !== 'streaming' && m.content.trim().length > 0)
    .slice(-MAX_RECENT_HISTORY)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, MAX_HISTORY_CHARS),
    }));
}

async function consumeSseStream(
  response: Response,
  onDelta?: (fullTextSoFar: string) => void
): Promise<{ reply: string; model?: string }> {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming is unavailable. Please tap Retry.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let fullReply = '';
  let model: string | undefined;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split(/\r?\n\r?\n/);
    buffer = frames.pop() ?? '';

    for (const frame of frames) {
      const lines = frame.split(/\r?\n/);
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const rawJson = line.slice(5).trim();
        if (!rawJson) continue;

        let event: { type?: string; text?: string; model?: string; error?: string };
        try {
          event = JSON.parse(rawJson) as {
            type?: string;
            text?: string;
            model?: string;
            error?: string;
          };
        } catch {
          continue;
        }

        if (event.type === 'error') {
          throw new Error(event.error || 'Atlas could not respond right now. Please tap Retry.');
        }

        if (event.type === 'reset') {
          fullReply = '';
          onDelta?.('');
          continue;
        }

        if (event.type === 'delta' && typeof event.text === 'string' && event.text.length > 0) {
          fullReply += event.text;
          onDelta?.(fullReply);
        }

        if (event.type === 'done' && typeof event.model === 'string') {
          model = event.model;
        }
      }
    }
  }

  const reply = fullReply.trim();
  if (!reply) {
    throw new Error('Atlas returned an empty response. Please tap Retry.');
  }
  return { reply, model };
}

export const atlasService: AtlasServiceContract = {
  async sendMessage({ userMessage, contextInput, simulateError = false, onDelta }) {
    const trimmed = userMessage.trim();
    if (!trimmed) {
      throw new Error('Please enter a message before sending.');
    }

    const recentHistory = sanitizeHistoryForApi(contextInput.fullChatHistory);
    const contextBlock = buildCompactAtlasContext(contextInput);
    const useStream = typeof onDelta === 'function';
    const payloadSent: AtlasRequestPayload = {
      contextBlock,
      recentHistory,
      userMessage: trimmed,
      personality: contextInput.personality,
      ...(useStream ? { stream: true } : {}),
      ...(simulateError ? { simulateError: true } : {}),
    };

    let response: Response;
    try {
      response = await fetch('/api/atlas/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payloadSent),
      });
    } catch {
      throw new Error('Could not connect to Atlas. Check your connection and tap Retry.');
    }

    const contentType = response.headers.get('content-type') || '';
    if (useStream && response.ok && contentType.includes('text/event-stream')) {
      const streamed = await consumeSseStream(response, onDelta);
      return {
        reply: streamed.reply,
        model: streamed.model,
        payloadSent,
      };
    }

    let data: { reply?: unknown; model?: unknown; error?: unknown } | null = null;
    try {
      data = (await response.json()) as {
        reply?: unknown;
        model?: unknown;
        error?: unknown;
      };
    } catch {
      data = null;
    }

    if (!response.ok) {
      const serverMessage =
        typeof data?.error === 'string' && data.error.trim().length > 0
          ? data.error.trim()
          : 'Atlas could not respond right now. Please tap Retry.';
      throw new Error(serverMessage);
    }

    const reply = typeof data?.reply === 'string' ? data.reply.trim() : '';
    if (!reply) {
      throw new Error('Atlas returned an empty response. Please tap Retry.');
    }

    onDelta?.(reply);
    return {
      reply,
      model: typeof data?.model === 'string' ? data.model : undefined,
      payloadSent,
    };
  },

  async generateAiDailyHabits({
    profile,
    dateKey,
    rotationIndex,
    previousHabitTitles,
    simulateError = false,
  }) {
    let response: Response;
    try {
      response = await fetch('/api/atlas/habits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          goal: profile.goal,
          customGoalText: profile.customGoalText,
          experience: profile.experience,
          daysPerWeek: profile.daysPerWeek,
          ageRange: profile.ageRange,
          injuriesOrLimits: profile.injuriesOrLimits,
          equipment: profile.equipment,
          dateKey,
          rotationIndex,
          previousHabitTitles,
          ...(simulateError ? { simulateError: true } : {}),
        }),
      });
    } catch {
      throw new Error('Could not reach Atlas AI to generate habits. Check your connection and tap Retry.');
    }

    let data: {
      habits?: Array<{
        title?: unknown;
        category?: unknown;
        difficulty?: unknown;
        trigger?: unknown;
      }>;
      model?: unknown;
      error?: unknown;
    } | null = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      const serverMsg =
        typeof data?.error === 'string' && data.error.trim().length > 0
          ? data.error.trim()
          : 'Could not generate new AI habits right now. Please tap Retry.';
      throw new Error(serverMsg);
    }

    const rawList = Array.isArray(data?.habits) ? data.habits : [];
    const nowIso = new Date().toISOString();
    const habits: Habit[] = [];
    for (let idx = 0; idx < rawList.length; idx += 1) {
      const item = rawList[idx];
      const title = typeof item?.title === 'string' ? item.title.trim() : '';
      if (!title) continue;
      habits.push({
        id: `hab_ai_${dateKey}_${rotationIndex}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        category: (item.category as HabitCategory) || 'Health & Fitness',
        difficulty: (item.difficulty as HabitDifficulty) || 'medium',
        trigger:
          typeof item?.trigger === 'string' && item.trigger.trim()
            ? item.trigger.trim()
            : 'after breakfast',
        source: 'atlas',
        accepted: true,
        completedDates: [],
        createdAt: nowIso,
        isDailyRotated: true,
        rotationDateKey: dateKey,
      });
    }

    if (habits.length === 0) {
      throw new Error('Atlas returned an empty habit set. Please tap Retry.');
    }

    return {
      habits,
      model: typeof data?.model === 'string' ? data.model : undefined,
    };
  },

  getQuickTip(contextInput) {
    const todayKey = toLocalDateKey();
    const pending = contextInput.habits.filter(
      (h) => h.accepted && !h.completedDates.includes(todayKey)
    );
    const goalNote = contextInput.profile.customGoalText
      ? ` for "${contextInput.profile.customGoalText}"`
      : '';
    if (pending.length > 0) {
      return `Today's Atlas set${goalNote}: anchor "${pending[0].title}" right ${pending[0].trigger}—new habits rotate in tomorrow.`;
    }
    if (contextInput.recentSessions.length === 0) {
      return 'Start with 2–3 working sets at RPE 7–8 today and log your reps to set your baseline.';
    }
    return `All daily habits done${goalNote}. Fresh habits drop tomorrow—meanwhile, beat your last session volume or RPE for a Power Milestone XP bonus.`;
  },

  getLevelUpMessage(newLevel, userName, personality) {
    if (personality === 'Tough') {
      return `${userName}, you earned ${newLevel.name} (Level ${newLevel.level}). Standards just went up—keep stacking clean reps and daily habits.`;
    }
    if (personality === 'Gentle') {
      return `Congratulations, ${userName}! Reaching ${newLevel.name} (Level ${newLevel.level}) shows how steady daily effort compounds over time.`;
    }
    return `Well earned, ${userName}. You've reached Level ${newLevel.level}: ${newLevel.name}. Keep your warm-ups crisp and your habits anchored.`;
  },

  getStreakMilestoneMessage(streakDays, userName) {
    return `${streakDays}-day streak locked in, ${userName}. Consistency is doing the heavy lifting—keep protecting your daily trigger.`;
  },
};
