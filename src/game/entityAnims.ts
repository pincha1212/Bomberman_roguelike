import type { Direction, EnemyTypeId, PetVariantId } from './types';

export const PLAYER_DEFEAT_DURATION_MS = 1080;
export const ENEMY_DEFEAT_DURATION_MS = 480;
export const BOSS_DEFEAT_DURATION_MS = 960;
export const PET_HURT_DEFEAT_MS = 520;
export const MOUNT_TRANSITION_MS = 280;
export const DISMOUNT_TRANSITION_MS = 260;
export const WALL_BUMP_DURATION_MS = 230;
export const WALL_BUMP_DASH_DURATION_MS = 265;
export const WALL_BUMP_BOT_COOLDOWN_MS = 180;

export type DefeatEntityKind = 'player' | 'enemy' | 'boss' | 'pet';

export type PlayerDeathBodyFrame = 'shock' | 'slump' | 'koFlat';

export interface PlayerDeathSequencePose {
  bodyFrame: PlayerDeathBodyFrame;
  bodyAlpha: number;
  bodyOffsetX: number;
  bodyOffsetY: number;
  bodyScaleX: number;
  bodyScaleY: number;
  bodyRotRad: number;
  flashWhite: boolean;
  ghostAlpha: number;
  ghostOffsetX: number;
  ghostOffsetY: number;
  ghostScale: number;
  showDustRing: boolean;
  dustRingProgress: number;
  showDizzyStars: boolean;
  showSmokePuff: boolean;
  smokePuffProgress: number;
}

export interface DefeatPoseFrame {
  offsetX: number;
  offsetY: number;
  rotRad: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
  flashWhite: boolean;
  showDizzyStars: boolean;
  showXEyes: boolean;
  showGhostRise: boolean;
  showDustRing: boolean;
  dustRingProgress: number;
  collapseRatio: number;
}

export interface BeastAnimFrame {
  frameIndex: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotRad: number;
}

export interface MountTransitionState {
  kind: 'mount' | 'dismount';
  dir: Direction;
  timerMs: number;
  durationMs: number;
  /** World-space pixel offset from the beast anchor to the loose side position. */
  sideOffsetX: number;
  sideOffsetY: number;
}

export interface MountTransitionPose {
  progress: number;
  heroOffsetX: number;
  heroOffsetY: number;
  heroLiftPx: number;
  heroScaleX: number;
  heroScaleY: number;
  heroRotRad: number;
  beastOffsetY: number;
  beastScaleX: number;
  beastScaleY: number;
  showDustPuff: boolean;
  useVaultPose: boolean;
}

export interface WallBumpState {
  dir: Direction;
  timerMs: number;
  durationMs: number;
  isDashing: boolean;
}

export type WallBumpPhase = 'impact' | 'compress' | 'recover';

export interface WallBumpPose {
  progress: number;
  phase: WallBumpPhase;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotRad: number;
  riderExtraRotRad: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

/**
 * Computes the classic 4-frame Super Bomberman death sequence choreography
 * mapped onto the baked 2x2 character death sprite sheets:
 *   0.00..0.24  shock  -> recoil hop backward, arms wide, white hit flash
 *   0.24..0.48  slump  -> deflating cartoon slump with bounce settle
 *   0.48..0.72  koFlat -> flattened pancake KO slam + dust ring + dizzy stars
 *   0.72..1.00  ghost  -> KO fades softly as the character's ghost soul rises
 */
export function computePlayerDeathSequence(
  rawProgress: number,
  timeMs?: number
): PlayerDeathSequencePose {
  const p = clamp01(rawProgress);
  const tNow = timeMs ?? p * PLAYER_DEFEAT_DURATION_MS;

  if (p < 0.24) {
    const t = p / 0.24;
    const hop = Math.sin(t * Math.PI) * 18;
    const shake = Math.sin(tNow * 0.14) * (1 - t) * 2.5;
    return {
      bodyFrame: 'shock',
      bodyAlpha: 1,
      bodyOffsetX: shake,
      bodyOffsetY: -hop,
      bodyScaleX: 1 + Math.sin(t * Math.PI) * 0.12,
      bodyScaleY: 1 + Math.sin(t * Math.PI) * 0.08,
      bodyRotRad: Math.sin(t * Math.PI) * -0.1,
      flashWhite: t < 0.42 && Math.floor(tNow / 42) % 2 === 0,
      ghostAlpha: 0,
      ghostOffsetX: 0,
      ghostOffsetY: 0,
      ghostScale: 0.7,
      showDustRing: false,
      dustRingProgress: 0,
      showDizzyStars: false,
      showSmokePuff: false,
      smokePuffProgress: 0,
    };
  }

  if (p < 0.48) {
    const t = (p - 0.24) / 0.24;
    const e = easeOutCubic(t);
    const bounce = Math.sin(t * Math.PI) * 6 * (1 - t * 0.4);
    return {
      bodyFrame: 'slump',
      bodyAlpha: 1,
      bodyOffsetX: 0,
      bodyOffsetY: -bounce + e * 3,
      bodyScaleX: 1 + Math.sin(t * Math.PI) * 0.08,
      bodyScaleY: 1 - Math.sin(t * Math.PI) * 0.1,
      bodyRotRad: Math.sin(t * Math.PI) * 0.06,
      flashWhite: false,
      ghostAlpha: 0,
      ghostOffsetX: 0,
      ghostOffsetY: 0,
      ghostScale: 0.7,
      showDustRing: true,
      dustRingProgress: clamp01(t * 0.75),
      showDizzyStars: t > 0.3,
      showSmokePuff: false,
      smokePuffProgress: 0,
    };
  }

  if (p < 0.72) {
    const t = (p - 0.48) / 0.24;
    const squash = Math.sin(clamp01(t * 1.8) * Math.PI) * (1 - t * 0.65);
    return {
      bodyFrame: 'koFlat',
      bodyAlpha: 1,
      bodyOffsetX: 0,
      bodyOffsetY: 6 - squash * 2,
      bodyScaleX: 1.04 + squash * 0.14,
      bodyScaleY: 0.98 - squash * 0.16,
      bodyRotRad: 0,
      flashWhite: false,
      ghostAlpha: t > 0.7 ? ((t - 0.7) / 0.3) * 0.55 : 0,
      ghostOffsetX: Math.sin(tNow * 0.012) * 2,
      ghostOffsetY: -8 - (t > 0.7 ? ((t - 0.7) / 0.3) * 12 : 0),
      ghostScale: 0.65 + (t > 0.7 ? ((t - 0.7) / 0.3) * 0.25 : 0),
      showDustRing: t < 0.75,
      dustRingProgress: clamp01(0.3 + t * 0.9),
      showDizzyStars: true,
      showSmokePuff: t > 0.45,
      smokePuffProgress: clamp01((t - 0.45) / 0.55) * 0.45,
    };
  }

  const t = (p - 0.72) / 0.28;
  const e = easeOutCubic(t);
  return {
    bodyFrame: 'koFlat',
    bodyAlpha: Math.max(0, 1 - Math.pow(t, 0.95)),
    bodyOffsetX: 0,
    bodyOffsetY: 6,
    bodyScaleX: 1.04 - e * 0.08,
    bodyScaleY: 0.96 - e * 0.1,
    bodyRotRad: 0,
    flashWhite: false,
    ghostAlpha: t < 0.28 ? 0.55 + (t / 0.28) * 0.43 : Math.max(0, 0.98 * (1 - Math.pow((t - 0.28) / 0.72, 1.3))),
    ghostOffsetX: Math.sin(tNow * 0.013 + t * 3.5) * 5,
    ghostOffsetY: -20 - e * 28,
    ghostScale: 0.9 + e * 0.18,
    showDustRing: false,
    dustRingProgress: 1,
    showDizzyStars: t < 0.45,
    showSmokePuff: t < 0.85,
    smokePuffProgress: clamp01(0.45 + t * 0.65),
  };
}

/**
 * Computes crisp, lightweight defeat/KO pose choreography for every player hero,
 * enemy archetype, biome boss, and companion pet/mount — zero shadowBlur required.
 */
export function computeDefeatPose(
  kind: DefeatEntityKind,
  rawProgress: number,
  options?: { enemyType?: EnemyTypeId; petVariant?: PetVariantId; timeMs?: number }
): DefeatPoseFrame {
  const p = clamp01(rawProgress);
  const timeMs = options?.timeMs ?? p * 1000;

  if (kind === 'player') {
    // 0..0.28 impact recoil hop -> 0.28..0.62 tumble back flat -> 0.62..1.0 settle + rising puff
    if (p < 0.28) {
      const t = p / 0.28;
      const hop = Math.sin(t * Math.PI) * 16;
      return {
        offsetX: -t * 6,
        offsetY: -hop,
        rotRad: -t * 0.45,
        scaleX: 1 + Math.sin(t * Math.PI) * 0.14,
        scaleY: 1 - Math.sin(t * Math.PI) * 0.1,
        alpha: 1,
        flashWhite: t < 0.45 && Math.floor(timeMs / 45) % 2 === 0,
        showDizzyStars: false,
        showXEyes: true,
        showGhostRise: false,
        showDustRing: false,
        dustRingProgress: 0,
        collapseRatio: t * 0.2,
      };
    }
    if (p < 0.62) {
      const t = (p - 0.28) / 0.34;
      const eased = easeOutCubic(t);
      const bounce = Math.abs(Math.sin(t * Math.PI * 1.4)) * (1 - t) * 7;
      return {
        offsetX: -6 - eased * 6,
        offsetY: -bounce + eased * 6,
        rotRad: -0.45 - eased * 1.08, // lands flat on back (~-1.53 rad)
        scaleX: 1.05 - eased * 0.05,
        scaleY: 0.94 + Math.sin(t * Math.PI) * 0.06,
        alpha: 1,
        flashWhite: false,
        showDizzyStars: t > 0.35,
        showXEyes: true,
        showGhostRise: false,
        showDustRing: true,
        dustRingProgress: clamp01(t),
        collapseRatio: 0.2 + eased * 0.8,
      };
    }
    const t = (p - 0.62) / 0.38;
    return {
      offsetX: -12,
      offsetY: 6 - t * 4,
      rotRad: -1.53,
      scaleX: 1,
      scaleY: 0.92,
      alpha: Math.max(0, 1 - Math.pow(t, 1.35)),
      flashWhite: false,
      showDizzyStars: true,
      showXEyes: true,
      showGhostRise: true,
      showDustRing: t < 0.45,
      dustRingProgress: clamp01(0.65 + t * 0.8),
      collapseRatio: 1,
    };
  }

  if (kind === 'boss') {
    // Multi-stage heavy collapse: shudder recoil -> knee drop -> flat slam + fading dust waves
    const shake = Math.sin(timeMs * 0.085) * (1 - p) * 6;
    if (p < 0.42) {
      const t = p / 0.42;
      return {
        offsetX: shake,
        offsetY: -Math.sin(t * Math.PI) * 6 + t * 4,
        rotRad: Math.sin(timeMs * 0.06) * 0.12 * (1 - t * 0.3),
        scaleX: 1 + t * 0.08,
        scaleY: 1 - t * 0.12,
        alpha: 1,
        flashWhite: Math.floor(timeMs / 55) % 2 === 0,
        showDizzyStars: t > 0.5,
        showXEyes: true,
        showGhostRise: false,
        showDustRing: t > 0.25,
        dustRingProgress: clamp01((t - 0.25) / 0.75),
        collapseRatio: t * 0.35,
      };
    }
    if (p < 0.78) {
      const t = (p - 0.42) / 0.36;
      const e = easeOutCubic(t);
      return {
        offsetX: shake * 0.55,
        offsetY: 4 + e * 14,
        rotRad: -e * 0.38,
        scaleX: 1.08 + e * 0.16,
        scaleY: 0.88 - e * 0.42,
        alpha: 1 - e * 0.22,
        flashWhite: t < 0.25 && Math.floor(timeMs / 50) % 2 === 0,
        showDizzyStars: true,
        showXEyes: true,
        showGhostRise: false,
        showDustRing: true,
        dustRingProgress: e,
        collapseRatio: 0.35 + e * 0.65,
      };
    }
    const t = p >= 1 ? 1 : (p - 0.78) / 0.22;
    return {
      offsetX: 0,
      offsetY: 18 - t * 3,
      rotRad: -0.38,
      scaleX: 1.24 + t * 0.12,
      scaleY: Math.max(0.2, 0.46 - t * 0.24),
      alpha: t >= 1 ? 0 : Math.max(0, 0.78 * (1 - t)),
      flashWhite: false,
      showDizzyStars: false,
      showXEyes: true,
      showGhostRise: true,
      showDustRing: true,
      dustRingProgress: 0.5 + t * 0.5,
      collapseRatio: 1,
    };
  }

  if (kind === 'pet') {
    // Injured companion KO hop -> settled crouched slump
    const e = easeOutCubic(p);
    const hop = Math.sin(clamp01(p * 1.9) * Math.PI) * (p < 0.52 ? 12 : 0);
    return {
      offsetX: -Math.sin(p * Math.PI) * 5,
      offsetY: -hop + e * 5,
      rotRad: p < 0.55 ? -Math.sin(p * Math.PI) * 0.38 : -0.18,
      scaleX: 1 + e * 0.1,
      scaleY: 1 - e * 0.16,
      alpha: 0.86 + (1 - e) * 0.14,
      flashWhite: p < 0.22 && Math.floor(timeMs / 45) % 2 === 0,
      showDizzyStars: p > 0.3,
      showXEyes: true,
      showGhostRise: false,
      showDustRing: p > 0.2 && p < 0.72,
      dustRingProgress: clamp01((p - 0.2) / 0.52),
      collapseRatio: e,
    };
  }

  // Enemy archetypes: each has its own readable defeat motion
  const enemyType = options?.enemyType ?? 'ARANA';
  if (enemyType === 'DEATH_ECHO') {
    // Spectral upward dissolve
    const e = easeOutCubic(p);
    return {
      offsetX: Math.sin(p * Math.PI * 4) * 5 * (1 - p),
      offsetY: -e * 24,
      rotRad: Math.sin(p * Math.PI * 3) * 0.12,
      scaleX: Math.max(0.35, 1 - e * 0.55),
      scaleY: 1 + e * 0.45,
      alpha: Math.max(0, 1 - Math.pow(p, 1.2)),
      flashWhite: p < 0.22,
      showDizzyStars: false,
      showXEyes: p < 0.5,
      showGhostRise: true,
      showDustRing: p < 0.55,
      dustRingProgress: clamp01(p * 1.8),
      collapseRatio: e,
    };
  }
  if (enemyType === 'VOLADOR') {
    // Spiral wing-flutter tumble down to floor
    const e = easeOutCubic(p);
    const bounce = p > 0.65 ? Math.sin(((p - 0.65) / 0.35) * Math.PI) * 5 : 0;
    return {
      offsetX: Math.sin(p * Math.PI * 3) * 8 * (1 - p),
      offsetY: e * 12 - bounce,
      rotRad: e * 2.2 * (Math.sin(p * Math.PI) >= 0 ? 1 : 0.8),
      scaleX: 1 + e * 0.1,
      scaleY: Math.max(0.45, 1 - e * 0.4),
      alpha: Math.max(0, 1 - Math.max(0, (p - 0.48) / 0.52)),
      flashWhite: p < 0.18,
      showDizzyStars: p > 0.35 && p < 0.88,
      showXEyes: true,
      showGhostRise: false,
      showDustRing: p > 0.45,
      dustRingProgress: clamp01((p - 0.45) / 0.55),
      collapseRatio: e,
    };
  }
  if (enemyType === 'ESCARABAJO') {
    // Heavy armored beetle flips onto its back with a metallic bounce
    const hop = p < 0.45 ? Math.sin((p / 0.45) * Math.PI) * 14 : 0;
    const e = easeOutCubic(p);
    return {
      offsetX: -e * 8,
      offsetY: -hop + e * 5,
      rotRad: Math.PI * Math.min(1, p * 1.55), // flips upside down
      scaleX: 1.06 + (p > 0.5 ? Math.sin(timeMs * 0.05) * 0.04 : 0),
      scaleY: 0.92 - e * 0.1,
      alpha: Math.max(0, 1 - Math.max(0, (p - 0.52) / 0.48)),
      flashWhite: p < 0.2,
      showDizzyStars: p > 0.32 && p < 0.9,
      showXEyes: true,
      showGhostRise: false,
      showDustRing: p > 0.38,
      dustRingProgress: clamp01((p - 0.38) / 0.62),
      collapseRatio: e,
    };
  }
  // ARANA: leaps slightly and curls upside down on its back
  const hop = p < 0.4 ? Math.sin((p / 0.4) * Math.PI) * 11 : 0;
  const e = easeOutCubic(p);
  return {
    offsetX: Math.sin(p * Math.PI) * 5,
    offsetY: -hop + e * 6,
    rotRad: Math.PI * Math.min(1, p * 1.8),
    scaleX: 1.12 - e * 0.06,
    scaleY: Math.max(0.55, 0.95 - e * 0.35),
    alpha: Math.max(0, 1 - Math.max(0, (p - 0.5) / 0.5)),
    flashWhite: p < 0.2,
    showDizzyStars: p > 0.3 && p < 0.88,
    showXEyes: true,
    showGhostRise: false,
    showDustRing: p > 0.35,
    dustRingProgress: clamp01((p - 0.35) / 0.65),
    collapseRatio: e,
  };
}

/**
 * Computes lively gallop, idle-breathing, jump-tuck, and sprint-lean transforms
 * for companion mounts so they feel alive instead of freezing rigidly on frame 0.
 */
export function computeBeastAnimFrame(params: {
  dir: Direction;
  walkCycle: number;
  isMoving: boolean;
  isDashing?: boolean;
  isJumping?: boolean;
  isInjured?: boolean;
  dangerAlert?: boolean;
  isHappy?: boolean;
  isReleasing?: boolean;
  seedOffset?: number;
  timeMs: number;
}): BeastAnimFrame {
  const {
    dir,
    walkCycle,
    isMoving,
    isDashing = false,
    isJumping = false,
    isInjured = false,
    dangerAlert = false,
    isHappy = false,
    isReleasing = false,
    seedOffset = 0,
    timeMs,
  } = params;
  const localTimeMs = timeMs + seedOffset;

  if (isInjured) {
    // Soft exhausted breathing slump while recovering
    const breath = Math.sin(localTimeMs * 0.006);
    return {
      frameIndex: 0,
      offsetY: 4 + Math.max(0, breath) * 1.2,
      scaleX: 1.04 + breath * 0.025,
      scaleY: 0.84 - breath * 0.03,
      rotRad: -0.14 + Math.sin(localTimeMs * 0.004) * 0.03,
    };
  }

  if (isJumping) {
    return {
      frameIndex: 2,
      offsetY: -2,
      scaleX: 0.92,
      scaleY: 1.12,
      rotRad: dir === 'left' ? -0.12 : dir === 'right' ? 0.12 : 0,
    };
  }

  if (isMoving) {
    const speedMult = isDashing ? 1.85 : 1.4;
    const frameIndex = ((Math.floor(walkCycle * speedMult) % 4) + 4) % 4;
    const strideWave = Math.sin(walkCycle * (isDashing ? 2.4 : 2.0));
    const bounce = Math.abs(Math.cos(walkCycle * (isDashing ? 1.25 : 1.05)));
    const sideLean = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    return {
      frameIndex,
      offsetY: -bounce * (isDashing ? 4.8 : 3.4),
      scaleX: 1 + (0.45 - bounce) * (isDashing ? 0.13 : 0.085),
      scaleY: 1 - (0.45 - bounce) * (isDashing ? 0.11 : 0.075),
      rotRad: sideLean * (isDashing ? 0.095 : 0.045) + strideWave * (sideLean === 0 ? 0.032 : 0.02),
    };
  }

  // Nervous danger reaction: tense crouch-shiver when a bomb threatens nearby
  if (dangerAlert) {
    const shiver = Math.sin(localTimeMs * 0.032);
    const hop = Math.abs(Math.sin(localTimeMs * 0.014)) * 2.4;
    return {
      frameIndex: shiver > 0.25 ? 1 : 0,
      offsetY: -hop,
      scaleX: 1.05 - shiver * 0.035,
      scaleY: 0.95 + shiver * 0.04,
      rotRad: shiver * 0.075,
    };
  }

  // Releasing / preparing to trot free: eager springy crouch
  if (isReleasing) {
    const tremble = Math.sin(localTimeMs * 0.026);
    return {
      frameIndex: tremble > 0 ? 1 : 0,
      offsetY: 1.2 - Math.abs(tremble) * 1.6,
      scaleX: 1.06,
      scaleY: 0.93,
      rotRad: tremble * 0.06,
    };
  }

  // Happy emote burst: playful double-hop
  if (isHappy) {
    const bounce = Math.abs(Math.sin(localTimeMs * 0.015));
    return {
      frameIndex: bounce > 0.55 ? 2 : 1,
      offsetY: -bounce * 4.5,
      scaleX: 1 + (0.45 - bounce) * 0.09,
      scaleY: 1 - (0.45 - bounce) * 0.09,
      rotRad: Math.sin(localTimeMs * 0.01) * 0.06,
    };
  }

  // Living multi-beat idle animation: breathing, weight-shift sway, paw-shift, and occasional sniff/playful hop
  const breath = Math.sin(localTimeMs * 0.0048);
  const sway = Math.sin(localTimeMs * 0.0024 + 0.8);
  const idleCycle = (((localTimeMs % 3800) + 3800) % 3800) / 3800;
  const pawShift = idleCycle >= 0.74 && idleCycle <= 0.88;
  const longCycle = (((localTimeMs % 6400) + 6400) % 6400) / 6400;
  const sniffPulse =
    longCycle >= 0.18 && longCycle <= 0.34
      ? Math.sin(((longCycle - 0.18) / 0.16) * Math.PI * 2) * 0.045
      : 0;
  const playHop =
    longCycle >= 0.52 && longCycle <= 0.62
      ? Math.sin(((longCycle - 0.52) / 0.1) * Math.PI) * 2.6
      : 0;
  return {
    frameIndex: playHop > 0.8 ? 2 : pawShift ? 1 : 0,
    offsetY: -(breath * 0.5 + 0.5) * 1.65 - (pawShift ? 0.6 : 0) - playHop,
    scaleX: 1 + breath * 0.038 + (playHop > 0.5 ? -0.03 : 0),
    scaleY: 1 - breath * 0.044 + (playHop > 0.5 ? 0.045 : 0),
    rotRad: sway * 0.028 + sniffPulse,
  };
}

export function createMountTransitionState(
  kind: 'mount' | 'dismount',
  dir: Direction
): MountTransitionState {
  const durationMs = kind === 'mount' ? MOUNT_TRANSITION_MS : DISMOUNT_TRANSITION_MS;
  // Choose crisp lateral offset so the hero visibly hops onto or off the side of the mount
  const sideOffsetX = dir === 'right' ? -24 : dir === 'left' ? 24 : -20;
  const sideOffsetY = dir === 'down' ? -3 : dir === 'up' ? 6 : 2;
  return {
    kind,
    dir,
    timerMs: durationMs,
    durationMs,
    sideOffsetX,
    sideOffsetY,
  };
}

export function stepMountTransitionState(
  state: MountTransitionState | null | undefined,
  dtMs: number
): MountTransitionState | null {
  if (!state) return null;
  const nextTimer = state.timerMs - Math.max(0, dtMs);
  if (nextTimer <= 0) return null;
  return {
    ...state,
    timerMs: nextTimer,
  };
}

/**
 * Computes a smooth parabolic vault arc for the hero leaping into ('mount')
 * or off ('dismount') a companion pet's saddle, plus springy beast anticipation.
 */
export function computeMountTransitionPose(state: MountTransitionState): MountTransitionPose {
  const progress = clamp01(1 - state.timerMs / Math.max(1, state.durationMs));
  const arc = Math.sin(progress * Math.PI);

  if (state.kind === 'mount') {
    const e = easeOutCubic(progress);
    const landingSquash = progress > 0.72 ? Math.sin(((progress - 0.72) / 0.28) * Math.PI) : 0;
    return {
      progress,
      heroOffsetX: state.sideOffsetX * (1 - e),
      heroOffsetY: state.sideOffsetY * (1 - e),
      heroLiftPx: arc * 26,
      heroScaleX: progress < 0.7 ? 0.92 : 1 + landingSquash * 0.14,
      heroScaleY: progress < 0.7 ? 1.12 : 1 - landingSquash * 0.12,
      heroRotRad: (state.sideOffsetX < 0 ? 1 : -1) * arc * 0.22,
      beastOffsetY: landingSquash * 3,
      beastScaleX: 1 + landingSquash * 0.12,
      beastScaleY: 1 - landingSquash * 0.12,
      showDustPuff: progress > 0.65,
      useVaultPose: progress < 0.8,
    };
  }

  // dismount: leaps off saddle to the side with landing squash & relief bounce on beast
  const e = easeOutCubic(progress);
  const pop = Math.sin(Math.min(1, progress * 1.45) * Math.PI);
  return {
    progress,
    heroOffsetX: state.sideOffsetX * e,
    heroOffsetY: state.sideOffsetY * e,
    heroLiftPx: arc * 24,
    heroScaleX: progress < 0.7 ? 0.93 : 1 + Math.sin(((progress - 0.7) / 0.3) * Math.PI) * 0.12,
    heroScaleY: progress < 0.7 ? 1.1 : 1 - Math.sin(((progress - 0.7) / 0.3) * Math.PI) * 0.1,
    heroRotRad: (state.sideOffsetX < 0 ? -1 : 1) * arc * 0.2,
    beastOffsetY: -pop * 3,
    beastScaleX: 1 - pop * 0.05,
    beastScaleY: 1 + pop * 0.06,
    showDustPuff: progress > 0.68,
    useVaultPose: progress < 0.75,
  };
}

export function createWallBumpState(dir: Direction, isDashing = false): WallBumpState {
  const durationMs = isDashing ? WALL_BUMP_DASH_DURATION_MS : WALL_BUMP_DURATION_MS;
  return {
    dir,
    timerMs: durationMs,
    durationMs,
    isDashing,
  };
}

export function stepWallBumpState(
  state: WallBumpState | null | undefined,
  dtMs: number
): WallBumpState | null {
  if (!state) return null;
  const nextTimer = state.timerMs - Math.max(0, dtMs);
  if (nextTimer <= 0) return null;
  return {
    ...state,
    timerMs: nextTimer,
  };
}

/**
 * Computes a brief, subtle 3-phase wall-bump sprite transform:
 *   1) Impact   (0.00..0.24): leans slightly toward the wall direction
 *   2) Compress (0.24..0.56): brief squash against the wall axis preserving volume
 *   3) Recover  (0.56..1.00): smoothly eases back to neutral stance
 * All curve segments are C0-continuous across phase boundaries.
 */
export function computeWallBumpPose(state: WallBumpState): WallBumpPose {
  const progress = clamp01(1 - state.timerMs / Math.max(1, state.durationMs));
  const isDash = state.isDashing;
  const reachPx = isDash ? 2.8 : 1.65;
  const compAmp = isDash ? 0.15 : 0.095;
  const sideLeanMax = isDash ? 0.165 : 0.105;

  const isHorizontal = state.dir === 'left' || state.dir === 'right';
  const axisSign =
    state.dir === 'right' || state.dir === 'down' ? 1 : -1;
  // Lateral impacts tilt clearly into the wall; vertical impacts use a subtle pitch bias
  const rotPeak =
    state.dir === 'right'
      ? sideLeanMax
      : state.dir === 'left'
        ? -sideLeanMax
        : state.dir === 'up'
          ? sideLeanMax * 0.24
          : -sideLeanMax * 0.24;

  let phase: WallBumpPhase;
  let reachRatio: number;
  let leanRatio: number;
  let squashRatio: number;

  if (progress < 0.24) {
    phase = 'impact';
    const t = progress / 0.24;
    const snap = Math.sin(t * Math.PI * 0.5);
    reachRatio = snap;
    leanRatio = snap;
    squashRatio = easeOutCubic(t) * 0.2;
  } else if (progress < 0.56) {
    phase = 'compress';
    const t = (progress - 0.24) / 0.32;
    const hold = Math.cos(t * Math.PI * 0.5);
    reachRatio = 0.65 + 0.35 * hold;
    leanRatio = 0.38 + 0.62 * hold;
    squashRatio = 0.2 + 0.8 * Math.sin(t * Math.PI);
  } else {
    phase = 'recover';
    const t = (progress - 0.56) / 0.44;
    const inv = 1 - easeOutCubic(t);
    reachRatio = 0.65 * inv;
    leanRatio = 0.38 * inv;
    squashRatio = 0.2 * inv;
  }

  const offsetAlong = axisSign * reachPx * reachRatio * (isHorizontal ? 1 : 0.85);
  const scaleAlong = 1 - compAmp * squashRatio;
  const scalePerp = 1 + compAmp * 0.82 * squashRatio;
  const rotRad = rotPeak * leanRatio;

  return {
    progress,
    phase,
    offsetX: isHorizontal ? (offsetAlong || 0) : 0,
    offsetY: isHorizontal ? 0 : (offsetAlong || 0),
    scaleX: isHorizontal ? scaleAlong : scalePerp,
    scaleY: isHorizontal ? scalePerp : scaleAlong,
    rotRad: rotRad || 0,
    riderExtraRotRad: (rotRad * 0.45) || 0,
  };
}

export interface WallBumpEvalParams {
  wallBump: WallBumpState | null | undefined;
  lockedDir: Direction | null | undefined;
  cooldownMs: number | undefined;
  intendedDir: Direction | null;
  moved: boolean;
  slidCorner: boolean;
  didKickBomb: boolean;
  isDashing: boolean;
  isBot: boolean;
  canTrigger: boolean;
}

export interface WallBumpEvalResult {
  wallBump: WallBumpState | null;
  lockedDir: Direction | null;
  cooldownMs: number;
  triggered: boolean;
}

/**
 * Pure gating rule ensuring wall bumps fire once per flat obstacle stop,
 * ignore corner-assisted slides and successful bomb kicks, and never repeat
 * while the player or bot continues holding movement into the obstacle.
 */
export function evaluateWallBumpOnMove(params: WallBumpEvalParams): WallBumpEvalResult {
  const currentBump = params.wallBump ?? null;
  const currentCooldown = Math.max(0, params.cooldownMs ?? 0);

  if (!params.canTrigger || !params.intendedDir) {
    return {
      wallBump: currentBump,
      lockedDir: null,
      cooldownMs: currentCooldown,
      triggered: false,
    };
  }

  if (params.moved || params.slidCorner || params.didKickBomb) {
    return {
      wallBump: currentBump,
      lockedDir: params.slidCorner ? (params.lockedDir ?? null) : null,
      cooldownMs: currentCooldown,
      triggered: false,
    };
  }

  if (params.lockedDir === params.intendedDir) {
    return {
      wallBump: currentBump,
      lockedDir: params.lockedDir,
      cooldownMs: currentCooldown,
      triggered: false,
    };
  }

  if (params.isBot && currentCooldown > 0) {
    return {
      wallBump: currentBump,
      lockedDir: params.intendedDir,
      cooldownMs: currentCooldown,
      triggered: false,
    };
  }

  return {
    wallBump: createWallBumpState(params.intendedDir, params.isDashing),
    lockedDir: params.intendedDir,
    cooldownMs: params.isBot ? WALL_BUMP_BOT_COOLDOWN_MS : 0,
    triggered: true,
  };
}
