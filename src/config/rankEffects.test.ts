import assert from 'node:assert/strict';
import test from 'node:test';
import { LEVELS } from './xp.config';
import {
  RANK_EFFECT_PROFILES,
  getPerimeterBoltPositions,
  getRankEffectProfile,
  normalizeRotationDeg,
} from './rankEffects';

test('every rank has a unique smoky profile scaling intensity with level', () => {
  assert.equal(Object.keys(RANK_EFFECT_PROFILES).length, LEVELS.length);
  let prevIntensity = 0;
  for (const lvl of LEVELS) {
    const profile = getRankEffectProfile(lvl.id);
    assert.ok(profile.primary.length > 0);
    assert.ok(profile.boltCount >= 8, `Expected at least 8 bolts for ${lvl.name}`);
    assert.ok(
      profile.intensity > prevIntensity,
      `Expected ${lvl.name} smoke intensity (${profile.intensity}) > ${prevIntensity}`
    );
    prevIntensity = profile.intensity;
  }
});

test('perimeter bolts are evenly distributed inside plate bounds', () => {
  const bolts = getPerimeterBoltPositions(8, 41);
  assert.equal(bolts.length, 8);
  for (const b of bolts) {
    assert.ok(b.x >= 5 && b.x <= 95);
    assert.ok(b.y >= 5 && b.y <= 95);
  }
  // Opposite bolts mirror around center (50, 50)
  assert.ok(Math.abs(bolts[0].x + bolts[4].x - 100) < 0.001);
  assert.ok(Math.abs(bolts[0].y + bolts[4].y - 100) < 0.001);
});

test('normalizeRotationDeg maps arbitrary spins cleanly to [0, 360)', () => {
  assert.equal(normalizeRotationDeg(0), 0);
  assert.equal(normalizeRotationDeg(360), 0);
  assert.equal(normalizeRotationDeg(725), 5);
  assert.equal(normalizeRotationDeg(-90), 270);
});
