import type { LevelId } from '../types';

export interface RankSmokeProfile {
  /** Primary smoke plume color (RGBA or hex) */
  primary: string;
  /** Secondary drifting plume color */
  secondary: string;
  /** Accent highlight wisp color */
  accent: string;
  /** Rim glow color matching the forged metal emblem */
  rimGlow: string;
  /** Base intensity (0.28 subtle for Recruit up to 0.92 mythic for Immortal) */
  intensity: number;
  /** Smoke drift cycle duration in seconds (faster = fiercer higher rank) */
  durationSec: number;
  /** Number of visible perimeter bolts on the metal backplate wall */
  boltCount: number;
  /** Engraved subtitle shown on the forged metal backplate */
  metalStamp: string;
  /** Subtle metallic rim tint accent */
  plateBorderTint: string;
}

export const RANK_EFFECT_PROFILES: Record<LevelId, RankSmokeProfile> = {
  recruit: {
    primary: 'rgba(184, 115, 68, 0.55)',
    secondary: 'rgba(120, 74, 42, 0.45)',
    accent: 'rgba(224, 163, 112, 0.38)',
    rimGlow: 'rgba(184, 115, 68, 0.45)',
    intensity: 0.38,
    durationSec: 8.5,
    boltCount: 8,
    metalStamp: 'FORGED IRON · I',
    plateBorderTint: 'rgba(196, 134, 88, 0.45)',
  },
  guardian: {
    primary: 'rgba(63, 168, 158, 0.62)',
    secondary: 'rgba(29, 94, 89, 0.52)',
    accent: 'rgba(240, 154, 62, 0.42)',
    rimGlow: 'rgba(63, 168, 158, 0.52)',
    intensity: 0.5,
    durationSec: 7.4,
    boltCount: 8,
    metalStamp: 'JADE STEEL · II',
    plateBorderTint: 'rgba(84, 194, 182, 0.5)',
  },
  sentinel: {
    primary: 'rgba(92, 169, 230, 0.68)',
    secondary: 'rgba(36, 83, 122, 0.55)',
    accent: 'rgba(166, 220, 248, 0.48)',
    rimGlow: 'rgba(92, 169, 230, 0.58)',
    intensity: 0.58,
    durationSec: 6.8,
    boltCount: 8,
    metalStamp: 'COBALT PLATE · III',
    plateBorderTint: 'rgba(122, 192, 244, 0.55)',
  },
  reaper: {
    primary: 'rgba(227, 181, 75, 0.72)',
    secondary: 'rgba(128, 95, 26, 0.56)',
    accent: 'rgba(255, 235, 156, 0.52)',
    rimGlow: 'rgba(227, 181, 75, 0.62)',
    intensity: 0.66,
    durationSec: 6.2,
    boltCount: 8,
    metalStamp: 'GILDED ARMOR · IV',
    plateBorderTint: 'rgba(232, 190, 86, 0.6)',
  },
  warlord: {
    primary: 'rgba(217, 65, 59, 0.78)',
    secondary: 'rgba(115, 28, 25, 0.62)',
    accent: 'rgba(76, 195, 247, 0.5)',
    rimGlow: 'rgba(217, 65, 59, 0.68)',
    intensity: 0.76,
    durationSec: 5.6,
    boltCount: 8,
    metalStamp: 'CRIMSON WALL · V',
    plateBorderTint: 'rgba(224, 92, 82, 0.62)',
  },
  champion: {
    primary: 'rgba(157, 92, 224, 0.8)',
    secondary: 'rgba(224, 180, 78, 0.58)',
    accent: 'rgba(196, 148, 252, 0.6)',
    rimGlow: 'rgba(176, 122, 238, 0.7)',
    intensity: 0.84,
    durationSec: 5.0,
    boltCount: 8,
    metalStamp: 'ROYAL ALLOY · VI',
    plateBorderTint: 'rgba(214, 172, 92, 0.68)',
  },
  immortal: {
    primary: 'rgba(61, 166, 242, 0.82)',
    secondary: 'rgba(240, 195, 82, 0.66)',
    accent: 'rgba(232, 84, 84, 0.55)',
    rimGlow: 'rgba(240, 195, 82, 0.78)',
    intensity: 0.94,
    durationSec: 4.5,
    boltCount: 8,
    metalStamp: 'IMMORTAL CORE · VII',
    plateBorderTint: 'rgba(245, 206, 102, 0.76)',
  },
};

export function getRankEffectProfile(levelId: LevelId): RankSmokeProfile {
  return RANK_EFFECT_PROFILES[levelId];
}

/** Computes evenly spaced bolt coordinates (in % of a square plate) around the perimeter. */
export function getPerimeterBoltPositions(count = 8, radiusPercent = 41): Array<{ x: number; y: number; angleDeg: number }> {
  const safeCount = Math.max(4, count);
  const positions: Array<{ x: number; y: number; angleDeg: number }> = [];
  for (let i = 0; i < safeCount; i += 1) {
    const angleDeg = (i * 360) / safeCount - 90;
    const rad = (angleDeg * Math.PI) / 180;
    positions.push({
      x: 50 + Math.cos(rad) * radiusPercent,
      y: 50 + Math.sin(rad) * radiusPercent,
      angleDeg,
    });
  }
  return positions;
}

/** Normalizes any drag angle cleanly into [0, 360). */
export function normalizeRotationDeg(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}
