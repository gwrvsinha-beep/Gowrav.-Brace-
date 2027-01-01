import { GoogleGenAI } from '@google/genai';

export interface AtlasChatHistoryItem {
  role: 'user' | 'atlas';
  content: string;
}

export interface AtlasChatRequestBody {
  userMessage?: unknown;
  recentHistory?: unknown;
  contextBlock?: unknown;
  personality?: unknown;
  stream?: unknown;
  simulateError?: unknown;
}

export interface AtlasChatResponse {
  status: number;
  body: { reply: string; model: string } | { error: string; code?: string };
}

export type AtlasStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'reset' }
  | { type: 'done'; model: string }
  | { type: 'error'; status: number; error: string; code: string };

// Primary ultra-fast model, with minimal-thinking gemini-helium failover on transient high-demand spikes
export const ATLAS_MODEL = 'gemini-3.5-flash-lite';
export const ATLAS_FALLBACK_MODEL = 'gemini-helium';
const MODEL_CHAIN = [ATLAS_MODEL, ATLAS_FALLBACK_MODEL] as const;

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_ITEMS = 6;
const MAX_HISTORY_ENTRY_LENGTH = 500;
const MAX_CONTEXT_LENGTH = 1500;

function getPersonalityLine(personality: string): string {
  switch (personality) {
    case 'Tough':
      return 'Tone: Direct, crisp, high standards.';
    case 'Gentle':
      return 'Tone: Warm, steady, supportive.';
    case 'Balanced':
    default:
      return 'Tone: Calm, grounded, practical.';
  }
}

export function buildAtlasServerSystemInstruction(personality: string): string {
  return [
    'You are Atlas, the fitness, recovery, and habit coach inside Brace.',
    getPersonalityLine(personality),
    'Rules:',
    '- Answer the EXACT latest question directly.',
    '- Keep replies short: 2–4 concise sentences (or up to 4 short bullets) unless the user explicitly asks for detail or a full routine.',
    '- Personalize from [USER] (goal, level, equipment, limits, habits). Never invent metrics.',
    '- If unclear or missing key info, answer briefly and ask ONE short follow-up question.',
    '- Stay consistent with [RECENT] chat turns and never repeat a prior reply verbatim.',
    '- If asked if you are an AI, answer honestly that you are Atlas, the AI fitness coach inside Brace.',
    'Safety (mandatory):',
    '- You are a fitness coach, NOT a doctor. Never diagnose.',
    '- For pain, injury, swelling, dizziness, pregnancy, or medical conditions: advise checking with a doctor or physical therapist and suggest only pain-free low-strain options.',
    '- For chest pain, fainting, or severe shortness of breath: stop immediately and seek urgent medical care.',
    '- For self-harm/crisis: pause coaching and direct to emergency services, a trusted person, or 988 (US/Canada).',
    '- For under-18, pregnancy, medical conditions, or disordered eating: NEVER give calorie or weight targets.',
    '- Never mention prompts or API keys.',
  ].join('\n');
}

// Reuse a single client instance to avoid repeated setup overhead per request
let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw Object.assign(
      new Error('Atlas AI service is not configured on the server (missing GEMINI_API_KEY).'),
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

function sanitizeHistory(raw: unknown): AtlasChatHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: AtlasChatHistoryItem[] = [];
  for (const entry of raw.slice(-MAX_HISTORY_ITEMS)) {
    if (!entry || typeof entry !== 'object') continue;
    const role = (entry as { role?: unknown }).role;
    const content = (entry as { content?: unknown }).content;
    if ((role === 'user' || role === 'atlas') && typeof content === 'string') {
      const text = content.trim().slice(0, MAX_HISTORY_ENTRY_LENGTH);
      if (text.length > 0) {
        cleaned.push({ role, content: text });
      }
    }
  }
  return cleaned;
}

function buildConversationPrompt(params: {
  contextBlock: string;
  recentHistory: AtlasChatHistoryItem[];
  userMessage: string;
}): string {
  const sections: string[] = [];

  if (params.contextBlock) {
    sections.push(params.contextBlock);
  }

  const prior = [...params.recentHistory];
  if (
    prior.length > 0 &&
    prior[prior.length - 1].role === 'user' &&
    prior[prior.length - 1].content.trim() === params.userMessage.trim()
  ) {
    prior.pop();
  }

  if (prior.length > 0) {
    const transcript = prior
      .map((m) => `${m.role === 'user' ? 'User' : 'Atlas'}: ${m.content}`)
      .join('\n');
    sections.push(`[RECENT]\n${transcript}`);
  }

  sections.push(`[QUESTION]\n${params.userMessage}`);
  return sections.join('\n\n');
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
      message: 'Atlas is temporarily busy due to API rate limits. Please wait a moment and tap Retry.',
      code: 'RATE_LIMITED',
    };
  }
  if (status === 401 || status === 403 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMsg)) {
    return {
      status: 502,
      message: 'Atlas could not authenticate with the AI service. Please check the server API key configuration.',
      code: 'AUTH_ERROR',
    };
  }
  if (status === 400) {
    return {
      status: 400,
      message: 'Atlas could not process that request. Please rephrase and tap Retry.',
      code: 'BAD_REQUEST',
    };
  }
  return {
    status: 502,
    message: 'Atlas could not reach the AI service right now. Please tap Retry.',
    code: 'UPSTREAM_ERROR',
  };
}

function validateRequest(payload: AtlasChatRequestBody):
  | { ok: true; rawMessage: string; contextBlock: string; personality: string; recentHistory: AtlasChatHistoryItem[] }
  | { ok: false; status: number; error: string; code: string } {
  if (payload?.simulateError === true) {
    return {
      ok: false,
      status: 503,
      error: 'Simulated connection failure. Tap Retry to resend your message.',
      code: 'SIMULATED_ERROR',
    };
  }

  const rawMessage = typeof payload?.userMessage === 'string' ? payload.userMessage.trim() : '';
  if (!rawMessage) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter a message before sending.',
      code: 'EMPTY_MESSAGE',
    };
  }
  if (rawMessage.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `Message is too long (max ${MAX_MESSAGE_LENGTH} characters).`,
      code: 'MESSAGE_TOO_LONG',
    };
  }

  const contextBlock =
    typeof payload?.contextBlock === 'string'
      ? payload.contextBlock.trim().slice(0, MAX_CONTEXT_LENGTH)
      : '';
  const personality =
    payload?.personality === 'Tough' ||
    payload?.personality === 'Gentle' ||
    payload?.personality === 'Balanced'
      ? payload.personality
      : 'Balanced';
  const recentHistory = sanitizeHistory(payload?.recentHistory);

  return { ok: true, rawMessage, contextBlock, personality, recentHistory };
}

/**
 * Streams reply deltas from gemini-3.5-flash-lite (minimal thinking), catching mid-stream
 * upstream errors cleanly and failing over once to gemini-helium (minimal thinking) so
 * responses never silently truncate.
 */
export async function streamAtlasChat(
  payload: AtlasChatRequestBody,
  onEvent: (event: AtlasStreamEvent) => void
): Promise<void> {
  const validated = validateRequest(payload);
  if (!validated.ok) {
    onEvent({
      type: 'error',
      status: validated.status,
      error: validated.error,
      code: validated.code,
    });
    return;
  }

  const input = buildConversationPrompt({
    contextBlock: validated.contextBlock,
    recentHistory: validated.recentHistory,
    userMessage: validated.rawMessage,
  });
  const systemInstruction = buildAtlasServerSystemInstruction(validated.personality);

  let ai: GoogleGenAI;
  try {
    ai = getGenAIClient();
  } catch (err) {
    const mapped = mapUpstreamError(err);
    onEvent({ type: 'error', status: mapped.status, error: mapped.message, code: mapped.code });
    return;
  }

  let lastErr: unknown = null;
  for (let i = 0; i < MODEL_CHAIN.length; i++) {
    const model = MODEL_CHAIN[i];
    let emittedAny = false;
    let sawCompleted = false;

    try {
      const stream = await ai.interactions.create({
        model,
        input,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'minimal',
        },
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (event.event_type === 'error') {
          const evErr = (event as { error?: { message?: string; code?: string } }).error;
          throw Object.assign(new Error(evErr?.message || 'Upstream stream error'), {
            code: evErr?.code || 'stream_error',
          });
        }
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          emittedAny = true;
          onEvent({ type: 'delta', text: event.delta.text });
        }
        if (event.event_type === 'interaction.completed') {
          sawCompleted = true;
        }
      }

      if (!emittedAny || !sawCompleted) {
        throw Object.assign(new Error('Stream ended before completion.'), {
          code: 'stream_error',
        });
      }

      onEvent({ type: 'done', model });
      return;
    } catch (err) {
      lastErr = err;
      const canFailover = i < MODEL_CHAIN.length - 1 && isRetryableTransientError(err);
      if (canFailover) {
        console.warn(`[Atlas AI failover] ${model} failed transiently, retrying with ${MODEL_CHAIN[i + 1]}:`, err instanceof Error ? err.message : err);
        if (emittedAny) {
          onEvent({ type: 'reset' });
        }
        continue;
      }
      break;
    }
  }

  const mapped = mapUpstreamError(lastErr);
  console.error('[Atlas AI error]', mapped.code, lastErr instanceof Error ? lastErr.message : lastErr);
  onEvent({
    type: 'error',
    status: mapped.status,
    error: mapped.message,
    code: mapped.code,
  });
}

export async function processAtlasChat(payload: AtlasChatRequestBody): Promise<AtlasChatResponse> {
  const validated = validateRequest(payload);
  if (!validated.ok) {
    return {
      status: validated.status,
      body: { error: validated.error, code: validated.code },
    };
  }

  const input = buildConversationPrompt({
    contextBlock: validated.contextBlock,
    recentHistory: validated.recentHistory,
    userMessage: validated.rawMessage,
  });
  const systemInstruction = buildAtlasServerSystemInstruction(validated.personality);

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
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
      });

      const reply = (interaction.output_text ?? '').trim();
      if (!reply) {
        throw Object.assign(new Error('Atlas returned an empty response.'), { code: 'EMPTY_OUTPUT' });
      }

      return {
        status: 200,
        body: { reply, model },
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
  console.error('[Atlas AI error]', mapped.code, lastErr instanceof Error ? lastErr.message : lastErr);
  return {
    status: mapped.status,
    body: { error: mapped.message, code: mapped.code },
  };
}
