import { Direction, GridPoint, TileType } from './types';

export type SkullCurseId = 'diarrhea' | 'fast' | 'reverse' | 'short_range';

export interface SkullCurseState {
  id: SkullCurseId;
  remainingMs: number;
  durationMs: number;
  transferCooldownMs: number;
  autoDropTimerMs: number;
}

export interface SkullCurseMeta {
  id: SkullCurseId;
  label: string;
  shortTag: string;
  color: string;
  hint: string;
}

export const SKULL_CURSE_DURATION_MS = 10000;
export const SKULL_TRANSFER_COOLDOWN_MS = 950;
export const SKULL_DIARRHEA_INTERVAL_MS = 920;
export const RUBBER_MAX_BOUNCES = 3;
export const ITEM_BURN_IMMUNE_MS = 700;

export const SKULL_CURSE_ORDER: readonly SkullCurseId[] = [
  'diarrhea',
  'fast',
  'reverse',
  'short_range',
] as const;

export const SKULL_CURSE_META: Record<SkullCurseId, SkullCurseMeta> = {
  diarrhea: {
    id: 'diarrhea',
    label: '¡BOMBAS SIN PARAR!',
    shortTag: 'BOMBAS!',
    color: '#c084fc',
    hint: 'Coloca bombas automáticamente',
  },
  fast: {
    id: 'fast',
    label: '¡VELOCIDAD LOCA!',
    shortTag: 'TURBO!',
    color: '#f472b6',
    hint: 'Corres demasiado rápido',
  },
  reverse: {
    id: 'reverse',
    label: '¡CONTROLES INVERTIDOS!',
    shortTag: 'INVERT!',
    color: '#a3e635',
    hint: 'Direcciones al revés',
  },
  short_range: {
    id: 'short_range',
    label: '¡FUEGO MÍNIMO!',
    shortTag: 'RANGO 1',
    color: '#fb923c',
    hint: 'Alcance reducido a 1 casilla',
  },
};

export function createSkullCurse(id: SkullCurseId): SkullCurseState {
  return {
    id,
    remainingMs: SKULL_CURSE_DURATION_MS,
    durationMs: SKULL_CURSE_DURATION_MS,
    transferCooldownMs: SKULL_TRANSFER_COOLDOWN_MS,
    autoDropTimerMs: id === 'diarrhea' ? 350 : 0,
  };
}

export function pickRandomSkullCurse(roll01 = Math.random()): SkullCurseId {
  const clamped = Math.max(0, Math.min(0.999999, roll01));
  const idx = Math.floor(clamped * SKULL_CURSE_ORDER.length);
  return SKULL_CURSE_ORDER[idx];
}

export function stepSkullCurse(
  state: SkullCurseState | null | undefined,
  dtMs: number
): { next: SkullCurseState | null; triggerAutoBomb: boolean } {
  if (!state) return { next: null, triggerAutoBomb: false };
  const remainingMs = state.remainingMs - Math.max(0, dtMs);
  if (remainingMs <= 0) {
    return { next: null, triggerAutoBomb: false };
  }
  const transferCooldownMs = Math.max(0, state.transferCooldownMs - Math.max(0, dtMs));
  let autoDropTimerMs = state.autoDropTimerMs;
  let triggerAutoBomb = false;
  if (state.id === 'diarrhea') {
    autoDropTimerMs -= Math.max(0, dtMs);
    if (autoDropTimerMs <= 0) {
      autoDropTimerMs = SKULL_DIARRHEA_INTERVAL_MS;
      triggerAutoBomb = true;
    }
  }
  return {
    next: {
      ...state,
      remainingMs,
      transferCooldownMs,
      autoDropTimerMs,
    },
    triggerAutoBomb,
  };
}

export function invertDirection(dir: Direction): Direction {
  switch (dir) {
    case 'up':
      return 'down';
    case 'down':
      return 'up';
    case 'left':
      return 'right';
    case 'right':
      return 'left';
  }
}

/**
 * Computes consecutive walkable tiles ahead along `dir` for a Line Bomb deploy.
 */
export function computeLineBombPlacements(params: {
  startGx: number;
  startGy: number;
  dir: Direction;
  maxCount: number;
  tiles: TileType[][];
  occupiedBombKeys: ReadonlySet<string>;
  blockedKeys?: ReadonlySet<string>;
}): GridPoint[] {
  const { startGx, startGy, dir, maxCount, tiles, occupiedBombKeys, blockedKeys } = params;
  if (maxCount <= 0) return [];
  const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const out: GridPoint[] = [];

  for (let step = 0; step < maxCount + 2 && out.length < maxCount; step++) {
    const gx = startGx + dx * step;
    const gy = startGy + dy * step;
    if (tiles[gy]?.[gx] !== TileType.EMPTY) break;
    const key = `${gx},${gy}`;
    if (blockedKeys?.has(key)) break;
    if (occupiedBombKeys.has(key)) continue;
    out.push({ x: gx, y: gy });
  }
  return out;
}

/**
 * Bounces a sliding rubber bomb cleanly off a wall/obstacle instead of stopping dead.
 */
export function reflectRubberBombVelocity(
  vx: number,
  vy: number,
  bouncesLeft: number
): { bounced: boolean; vx: number; vy: number; bouncesLeft: number } {
  if (bouncesLeft <= 0) {
    return { bounced: false, vx: 0, vy: 0, bouncesLeft: 0 };
  }
  if (Math.abs(vx) >= Math.abs(vy)) {
    return { bounced: true, vx: -vx * 0.92, vy, bouncesLeft: bouncesLeft - 1 };
  }
  return { bounced: true, vx, vy: -vy * 0.92, bouncesLeft: bouncesLeft - 1 };
}

/**
 * Stops every sliding bomb owned by `ownerPlayerId` cleanly at its nearest tile center.
 */
export function stopOwnedSlidingBombs<
  T extends { state: string; ownerPlayerId?: string; vx: number; vy: number; px: number; py: number; gx: number; gy: number }
>(bombs: T[], ownerPlayerId: string, tileSize: number): number {
  let stopped = 0;
  for (const b of bombs) {
    if (b.state !== 'SLIDING') continue;
    if (b.ownerPlayerId && b.ownerPlayerId !== ownerPlayerId) continue;
    b.state = 'IDLE';
    b.vx = 0;
    b.vy = 0;
    b.gx = Math.floor(b.px / tileSize);
    b.gy = Math.floor(b.py / tileSize);
    b.px = (b.gx + 0.5) * tileSize;
    b.py = (b.gy + 0.5) * tileSize;
    stopped += 1;
  }
  return stopped;
}

/**
 * Determines whether an exposed pickup (powerup OR skull curse) should be destroyed by an active explosion.
 */
export function shouldExplosionBurnPickup(
  pickup: { burnImmuneMs?: number; isSkull?: boolean; isCure?: boolean },
  itemBurnEnabled: boolean
): boolean {
  if (pickup.isCure) return false;
  if (!itemBurnEnabled) return false;
  if ((pickup.burnImmuneMs ?? 0) > 0) return false;
  return true;
}

