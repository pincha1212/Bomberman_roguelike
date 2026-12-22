import { BOMB_VARIANTS } from './bombs';
import { BombEntity, BombVariantId, ExplosionEntity, FloorLevel, QualityLevel, TILE_SIZE } from './types';

export interface DynamicLight2D {
  id: string;
  kind: 'bomb' | 'explosion' | 'afterglow';
  floorLevel?: FloorLevel;
  x: number;
  y: number;
  radiusPx: number;
  intensity: number; // 0..1.4
  cutoutStrength: number; // 0..1 alpha punched out of darkness mask
  tintColor: string;
  coreColor: string;
}

export interface ExplosionAfterglow {
  id: string;
  floorLevel?: FloorLevel;
  x: number;
  y: number;
  radiusPx: number;
  tintColor: string;
  coreColor: string;
  lifeMs: number;
  maxLifeMs: number;
}

export const QUALITY_LIGHT_BUDGET: Record<QualityLevel, { maxLights: number; enableBounce: boolean; enableRimTint: boolean }> = {
  low: { maxLights: 6, enableBounce: false, enableRimTint: false },
  medium: { maxLights: 14, enableBounce: true, enableRimTint: true },
  high: { maxLights: 24, enableBounce: true, enableRimTint: true },
};

export function computeBombLocalLight(bomb: BombEntity, animTimeMs: number): DynamicLight2D {
  const variant: BombVariantId = bomb.variant ?? 'classic';
  const spec = BOMB_VARIANTS[variant] ?? BOMB_VARIANTS.classic;
  const fuseRatio = Math.max(0, Math.min(1, bomb.timerMs / Math.max(1, bomb.fuseTotalMs)));
  const isCritical = !bomb.manualTrigger && (bomb.isSubMunition || fuseRatio <= 0.36);

  const flickerSpeed = isCritical ? 0.032 : 0.011;
  const flickerAmp = isCritical ? 0.14 : 0.06;
  const flicker = 1 + Math.sin(animTimeMs * flickerSpeed + bomb.gx * 1.7 + bomb.gy) * flickerAmp;

  const baseRadius = bomb.isSubMunition ? 72 : variant === 'pierce' ? 116 : 102;
  const urgencyRadiusBoost = isCritical ? (1 - fuseRatio / 0.36) * 26 : 0;
  const radiusPx = (baseRadius + urgencyRadiusBoost) * flicker;

  const baseIntensity = bomb.manualTrigger ? 0.56 : isCritical ? 0.92 : 0.68;
  const cutoutStrength = bomb.manualTrigger ? 0.65 : isCritical ? 0.92 : 0.76;

  return {
    id: `light_bomb_${bomb.id}`,
    kind: 'bomb',
    floorLevel: bomb.floorLevel ?? 0,
    x: bomb.px,
    y: bomb.py,
    radiusPx,
    intensity: Math.min(1.2, baseIntensity * flicker),
    cutoutStrength,
    tintColor: spec.outerFire,
    coreColor: spec.midFire,
  };
}

export function computeExplosionDynamicLights(exp: ExplosionEntity): DynamicLight2D[] {
  const t = Math.max(0, Math.min(1, exp.timerMs / Math.max(1, exp.durationMs)));
  if (t <= 0) return [];

  const variant: BombVariantId = exp.variant ?? 'classic';
  const spec = BOMB_VARIANTS[variant] ?? BOMB_VARIANTS.classic;

  // Initial flash peaks sharply in first 25% of lifetime, then decays smoothly
  const flashCurve = Math.pow(t, 0.72);
  const originX = exp.originPx ?? ((exp.cells[0]?.gx ?? 0) + 0.5) * TILE_SIZE;
  const originY = exp.originPy ?? ((exp.cells[0]?.gy ?? 0) + 0.5) * TILE_SIZE;

  const armCount = Math.max(1, exp.cells.length);
  const spreadRadius = Math.min(280, 178 + armCount * 8) * (0.86 + 0.28 * Math.sin((1 - t) * Math.PI));

  const lights: DynamicLight2D[] = [
    {
      id: `light_exp_core_${exp.id}`,
      kind: 'explosion',
      floorLevel: exp.floorLevel ?? 0,
      x: originX,
      y: originY,
      radiusPx: spreadRadius,
      intensity: Math.min(1.35, 1.25 * flashCurve),
      cutoutStrength: Math.min(1, 0.98 * Math.pow(t, 0.45)),
      tintColor: spec.outerFire,
      coreColor: spec.coreFire,
    },
  ];

  // Add tip lights on longer explosion arms so corridors illuminate around corners
  for (let i = 0; i < exp.cells.length; i++) {
    const cell = exp.cells[i];
    if (!cell.isTip) continue;
    const cx = (cell.gx + 0.5) * TILE_SIZE;
    const cy = (cell.gy + 0.5) * TILE_SIZE;
    if (Math.hypot(cx - originX, cy - originY) < TILE_SIZE * 1.4) continue;
    lights.push({
      id: `light_exp_tip_${exp.id}_${i}`,
      kind: 'explosion',
      floorLevel: exp.floorLevel ?? 0,
      x: cx,
      y: cy,
      radiusPx: 122 * (0.85 + 0.2 * t),
      intensity: 0.78 * flashCurve,
      cutoutStrength: 0.82 * Math.pow(t, 0.55),
      tintColor: spec.outerFire,
      coreColor: spec.midFire,
    });
  }

  return lights;
}

export function collectPrioritizedDynamicLights(
  bombs: BombEntity[],
  explosions: ExplosionEntity[],
  afterglows: ExplosionAfterglow[],
  animTimeMs: number,
  quality: QualityLevel
): DynamicLight2D[] {
  const budget = QUALITY_LIGHT_BUDGET[quality] ?? QUALITY_LIGHT_BUDGET.medium;
  const all: DynamicLight2D[] = [];

  for (let i = 0; i < explosions.length; i++) {
    const expLights = computeExplosionDynamicLights(explosions[i]);
    for (let j = 0; j < expLights.length; j++) {
      all.push(expLights[j]);
    }
  }

  for (let i = 0; i < bombs.length; i++) {
    const b = bombs[i];
    if (b.state === 'CARRIED') continue;
    all.push(computeBombLocalLight(b, animTimeMs));
  }

  for (let i = 0; i < afterglows.length; i++) {
    const ag = afterglows[i];
    const ratio = Math.max(0, Math.min(1, ag.lifeMs / Math.max(1, ag.maxLifeMs)));
    if (ratio <= 0.02) continue;
    const falloff = ratio * ratio;
    all.push({
      id: ag.id,
      kind: 'afterglow',
      floorLevel: ag.floorLevel ?? 0,
      x: ag.x,
      y: ag.y,
      radiusPx: ag.radiusPx * (0.8 + 0.2 * ratio),
      intensity: 0.65 * falloff,
      cutoutStrength: 0.68 * falloff,
      tintColor: ag.tintColor,
      coreColor: ag.coreColor,
    });
  }

  if (all.length <= budget.maxLights) {
    return all;
  }

  all.sort((a, b) => {
    const rank = (k: DynamicLight2D['kind']) => (k === 'explosion' ? 3 : k === 'bomb' ? 2 : 1);
    const diff = rank(b.kind) - rank(a.kind);
    return diff !== 0 ? diff : b.intensity - a.intensity;
  });

  return all.slice(0, budget.maxLights);
}

/**
 * Evaluates normalized illumination [0..1] at a world point from active dynamic lights
 * (used to boost entity visibility & apply warm/cryo rim lighting near bombs & blasts).
 */
export function computeLightIlluminationAt(
  x: number,
  y: number,
  lights: DynamicLight2D[]
): { illumination: number; dominantColor: string | null } {
  let maxIllum = 0;
  let dominantColor: string | null = null;

  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    const dist = Math.hypot(x - l.x, y - l.y);
    if (dist >= l.radiusPx) continue;
    const norm = 1 - dist / Math.max(1, l.radiusPx);
    const contrib = norm * norm * Math.min(1, l.cutoutStrength);
    if (contrib > maxIllum) {
      maxIllum = contrib;
      dominantColor = l.tintColor;
    }
  }

  return { illumination: Math.min(1, maxIllum), dominantColor };
}
