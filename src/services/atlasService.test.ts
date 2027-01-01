import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAtlasContext, buildCompactAtlasContext } from '../atlas/systemPrompt';
import { LEVELS } from '../config/xp.config';
import type { ChatMessage, UserProfile } from '../types';
import { atlasService } from './atlasService';
import { habitService } from './habitService';

const SAMPLE_PROFILE: UserProfile = {
  name: 'Alex',
  avatarInitials: 'AL',
  goal: 'build_strength',
  customGoalText: 'Hit 10 strict pull-ups in 8 weeks',
  experience: 'intermediate',
  daysPerWeek: 4,
  equipment: ['dumbbells', 'bodyweight'],
  injuriesOrLimits: 'Mild left shoulder impingement',
  ageRange: '25_34',
  heightCm: 178,
  weightKg: 76,
  weeklyWorkoutTarget: 4,
  onboardingCompleted: true,
  joinedDate: '2026-11-01',
};

test('buildAtlasContext includes goal, level, injuries, habits, and rolling summary when >20 msgs', () => {
  const habits = habitService.createSampleHabits();
  const history: ChatMessage[] = Array.from({ length: 24 }, (_, idx) => ({
    id: `m_${idx}`,
    role: idx % 2 === 0 ? 'user' : 'atlas',
    content: idx === 0 ? 'Can we plan my week around dumbbells?' : `Message ${idx}`,
    timestamp: new Date().toISOString(),
  }));

  const block = buildAtlasContext({
    profile: SAMPLE_PROFILE,
    level: LEVELS[1],
    totalXp: 640,
    streak: 15,
    habits,
    recentSessions: [],
    fullChatHistory: history,
    personality: 'Balanced',
  });

  assert.match(block, /Name: Alex/);
  assert.match(block, /Personal Goal \(typed by user\): Hit 10 strict pull-ups in 8 weeks/);
  assert.match(block, /Experience: Intermediate/);
  assert.match(block, /Injuries\/Limits: Mild left shoulder impingement/);
  assert.match(block, /Active Habits:/);
  assert.match(block, /Total XP: 640/);
  assert.match(block, /Current Streak: 15 days/);
  assert.match(block, /4 earlier messages covering: weekly training plan/);
});

test('buildCompactAtlasContext produces a concise summary under 350 characters', () => {
  const habits = habitService.createSampleHabits();
  const compact = buildCompactAtlasContext({
    profile: SAMPLE_PROFILE,
    level: LEVELS[1],
    totalXp: 640,
    streak: 15,
    habits,
    recentSessions: [],
    fullChatHistory: [],
    personality: 'Balanced',
  });

  assert.ok(compact.length < 350, `Expected compact context < 350 chars, got ${compact.length}`);
  assert.match(compact, /Alex/);
  assert.match(compact, /Hit 10 strict pull-ups in 8 weeks/);
  assert.match(compact, /Intermediate/);
  assert.match(compact, /Mild left shoulder impingement/);
  assert.match(compact, /Habits today:/);
});

test('atlasService sends only last 6 valid messages and streams SSE deltas cleanly', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  const capturedBodies: Array<Record<string, unknown>> = [];

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);

    const sseBody = new ReadableStream({
      start(controller) {
        const enc = new TextEncoder();
        controller.enqueue(enc.encode('data: {"type":"delta","text":"Try pause "}\n\n'));
        controller.enqueue(enc.encode('data: {"type":"delta","text":"bench reps."}\n\n'));
        controller.enqueue(enc.encode('data: {"type":"done","model":"gemini-3.5-flash-lite"}\n\n'));
        controller.close();
      },
    });

    return new Response(sseBody, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    });
  }) as typeof fetch;

  try {
    const habits = habitService.createSampleHabits();
    const history: ChatMessage[] = [
      ...Array.from({ length: 12 }, (_, idx) => ({
        id: `m_${idx}`,
        role: (idx % 2 === 0 ? 'user' : 'atlas') as 'user' | 'atlas',
        content: `Turn ${idx}`,
        timestamp: new Date().toISOString(),
      })),
      {
        id: 'err_1',
        role: 'atlas',
        content: 'Previous error',
        timestamp: new Date().toISOString(),
        status: 'failed',
        failedPrompt: 'old prompt',
      },
    ];

    const partials: string[] = [];
    const res = await atlasService.sendMessage({
      userMessage: 'How do I break a bench plateau?',
      contextInput: {
        profile: SAMPLE_PROFILE,
        level: LEVELS[0],
        totalXp: 340,
        streak: 15,
        habits,
        recentSessions: [],
        fullChatHistory: history,
        personality: 'Tough',
      },
      onDelta: (text) => partials.push(text),
    });

    assert.equal(capturedUrl, '/api/atlas/chat');
    assert.deepEqual(partials, ['Try pause ', 'Try pause bench reps.']);
    assert.equal(res.reply, 'Try pause bench reps.');
    assert.equal(res.model, 'gemini-3.5-flash-lite');

    const capturedBody = capturedBodies[0];
    assert.ok(capturedBody);
    assert.equal(capturedBody.stream, true);
    assert.equal(capturedBody.personality, 'Tough');

    const sentHistory = capturedBody.recentHistory as Array<{ role: string; content: string }>;
    assert.equal(sentHistory.length, 6);
    assert.equal(sentHistory[0].content, 'Turn 6');
    assert.equal(sentHistory[5].content, 'Turn 11');
    assert.ok(!sentHistory.some((h) => h.content === 'Previous error'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('atlasService propagates server, stream, and network errors with zero fallback reply', async () => {
  const originalFetch = globalThis.fetch;
  const habits = habitService.createSampleHabits();
  const baseInput = {
    profile: SAMPLE_PROFILE,
    level: LEVELS[0],
    totalXp: 340,
    streak: 3,
    habits,
    recentSessions: [],
    fullChatHistory: [],
    personality: 'Balanced' as const,
  };

  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'Upstream AI unavailable.' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(
      () => atlasService.sendMessage({ userMessage: 'Hello Atlas', contextInput: baseInput }),
      /Upstream AI unavailable\./
    );

    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;

    await assert.rejects(
      () => atlasService.sendMessage({ userMessage: 'Hello Atlas', contextInput: baseInput }),
      /Could not connect to Atlas/
    );

    globalThis.fetch = (async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode('data: {"type":"error","error":"Stream interrupted."}\n\n')
            );
            controller.close();
          },
        }),
        { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
      )) as typeof fetch;

    await assert.rejects(
      () =>
        atlasService.sendMessage({
          userMessage: 'Hello Atlas',
          contextInput: baseInput,
          onDelta: () => {},
        }),
      /Stream interrupted\./
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
