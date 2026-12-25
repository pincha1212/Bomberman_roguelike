import type { BossTypeId } from './types';

export type RgbTuple = readonly [number, number, number];

export interface BossPhaseVisualProfile {
  phase: 1 | 2 | 3;
  auraRgb: RgbTuple;
  /** Angular frequency in radians per ms for ground ring & glow pulsing */
  pulseFreq: number;
  /** Subtle idle breathing scale amplitude */
  breathAmp: number;
  /** Base alpha multiplier for ambient phase ring */
  ringAlphaBase: number;
  /** Whether to draw an extra subtle outer resonance ring around the boss shadow */
  showOuterRing: boolean;
  /** Optional subtle CSS filter string for the boss sprite (empty string = none) */
  spriteFilter: string;
}

const BASE_BOSS_AURA_RGB: Record<BossTypeId, RgbTuple> = {
  BOSS_ARANA: [239, 68, 68],
  BOSS_HIELO: [56, 189, 248],
  BOSS_VOLCAN: [249, 115, 22],
  BOSS_MUSGO: [74, 222, 128],
  BOSS_CORAL: [45, 212, 191],
  BOSS_OBSIDIANA: [192, 132, 252],
  BOSS_ARENA: [250, 204, 21],
};

// Target tint toward which each boss shifts subtly as it enters Phases 2 & 3
const ENRAGE_SHIFT_RGB: Record<BossTypeId, RgbTuple> = {
  BOSS_ARANA: [255, 45, 95],
  BOSS_HIELO: [165, 243, 252],
  BOSS_VOLCAN: [255, 210, 60],
  BOSS_MUSGO: [217, 249, 90],
  BOSS_CORAL: [56, 189, 248],
  BOSS_OBSIDIANA: [244, 114, 182],
  BOSS_ARENA: [249, 115, 22],
};

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function lerpRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  const k = Math.max(0, Math.min(1, t));
  return [
    clampByte(a[0] + (b[0] - a[0]) * k),
    clampByte(a[1] + (b[1] - a[1]) * k),
    clampByte(a[2] + (b[2] - a[2]) * k),
  ];
}

/**
 * Pure deterministic visual profile per boss type & phase.
 * Adds subtle visual rhythm (pulse cadence + breathing tempo) and gentle color shift
 * across phases 1 -> 2 -> 3 without changing gameplay mechanics or allocating images.
 */
export function getBossPhaseVisualProfile(
  bossType: BossTypeId,
  phase: 1 | 2 | 3,
  isHunting: boolean
): BossPhaseVisualProfile {
  const base = BASE_BOSS_AURA_RGB[bossType] ?? BASE_BOSS_AURA_RGB.BOSS_ARANA;
  const shift = ENRAGE_SHIFT_RGB[bossType] ?? ENRAGE_SHIFT_RGB.BOSS_ARANA;

  if (phase === 3) {
    return {
      phase: 3,
      auraRgb: lerpRgb(base, shift, 0.62),
      pulseFreq: isHunting ? 0.038 : 0.031,
      breathAmp: 0.056,
      ringAlphaBase: isHunting ? 0.28 : 0.16,
      showOuterRing: true,
      spriteFilter: isHunting
        ? 'contrast(1.14) saturate(1.22) brightness(1.04)'
        : 'contrast(1.09) saturate(1.16)',
    };
  }

  if (phase === 2) {
    return {
      phase: 2,
      auraRgb: lerpRgb(base, shift, 0.3),
      pulseFreq: isHunting ? 0.028 : 0.022,
      breathAmp: 0.044,
      ringAlphaBase: isHunting ? 0.21 : 0.1,
      showOuterRing: false,
      spriteFilter: isHunting ? 'contrast(1.07) saturate(1.13)' : 'contrast(1.04) saturate(1.08)',
    };
  }

  return {
    phase: 1,
    auraRgb: base,
    pulseFreq: isHunting ? 0.022 : 0.015,
    breathAmp: 0.032,
    ringAlphaBase: isHunting ? 0.16 : 0,
    showOuterRing: false,
    spriteFilter: '',
  };
}

export function computeBossPhasePulse(timeMs: number, profile: BossPhaseVisualProfile): number {
  return 0.5 + 0.5 * Math.sin(timeMs * profile.pulseFreq);
}
