import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_HABITS_DURATION_SEC,
  HABIT_TICK_DURATION_SEC,
  SAMPLE_RATE,
  synthesizeAllHabitsCompletePcm,
  synthesizeHabitTickPcm,
} from './soundService';

test('habit tick pop + chime waveform is under 1s, audible, and clip-free', () => {
  const pcm = synthesizeHabitTickPcm(SAMPLE_RATE);
  assert.ok(pcm.length > 0);
  const durationSec = pcm.length / SAMPLE_RATE;
  assert.equal(durationSec, HABIT_TICK_DURATION_SEC);
  assert.ok(durationSec < 1, `Expected tick sound < 1s, got ${durationSec}s`);

  let maxAbs = 0;
  for (let i = 0; i < pcm.length; i += 1) {
    const abs = Math.abs(pcm[i]);
    if (abs > maxAbs) maxAbs = abs;
  }
  assert.ok(maxAbs > 0.15, `Expected audible amplitude, got ${maxAbs}`);
  assert.ok(maxAbs <= 0.98, `Expected no clipping, got ${maxAbs}`);
  assert.ok(Math.abs(pcm[pcm.length - 1]) < 0.01, 'Expected smooth decay to silence');
});

test('all-habits complete celebration waveform is bigger than tick and under 1s', () => {
  const tick = synthesizeHabitTickPcm(SAMPLE_RATE);
  const done = synthesizeAllHabitsCompletePcm(SAMPLE_RATE);
  const doneDuration = done.length / SAMPLE_RATE;
  assert.equal(doneDuration, ALL_HABITS_DURATION_SEC);
  assert.ok(doneDuration < 1, `Expected completion sound < 1s, got ${doneDuration}s`);
  assert.ok(done.length > tick.length, 'Expected completion sound to be richer/longer than tick');

  let maxAbs = 0;
  for (let i = 0; i < done.length; i += 1) {
    const abs = Math.abs(done[i]);
    if (abs > maxAbs) maxAbs = abs;
  }
  assert.ok(maxAbs > 0.15, `Expected audible amplitude, got ${maxAbs}`);
  assert.ok(maxAbs <= 0.98, `Expected no clipping, got ${maxAbs}`);
  assert.ok(Math.abs(done[done.length - 1]) < 0.01, 'Expected smooth decay to silence');
});
