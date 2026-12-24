import {
  BombEntity,
  ConveyorBelt,
  Direction,
  FloorLevel,
  GridPoint,
  PressureTrap,
  PressureTrapKind,
  TILE_SIZE,
  TileType,
} from './types';

export const CONVEYOR_SPEED_DEFAULT = 112;
export const CONVEYOR_ENTITY_SPEED_MULT = 0.62;
export const TRAP_WARNING_MS = 550;
export const TRAP_TRIGGERED_MS = 380;
export const TRAP_COOLDOWN_MS = 2400;
export const TRAP_FROST_BOMB_EXTEND_MS = 1200;
export const TRAP_SPIKE_BOMB_FUSE_MS = 180;
export const TRAP_FROST_STUN_MS = 1100;

export function directionToVector(dir: Direction): { dx: number; dy: number } {
  switch (dir) {
    case 'up':
      return { dx: 0, dy: -1 };
    case 'down':
      return { dx: 0, dy: 1 };
    case 'left':
      return { dx: -1, dy: 0 };
    case 'right':
    default:
      return { dx: 1, dy: 0 };
  }
}

function hashSeed32(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 0x9e3779b9;
}

function makeLocalRng(seed: string): { next(): number; int(lo: number, hi: number): number } {
  let state = hashSeed32(seed);
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(lo: number, hi: number) {
      const a = Math.min(lo, hi);
      const b = Math.max(lo, hi);
      return a + Math.floor(this.next() * (b - a + 1));
    },
  };
}

export function findConveyorAtTile(
  conveyors: readonly ConveyorBelt[],
  gx: number,
  gy: number,
  floorLevel: FloorLevel = 0
): ConveyorBelt | null {
  for (const belt of conveyors) {
    if ((belt.floorLevel ?? 0) === floorLevel && belt.gx === gx && belt.gy === gy) return belt;
  }
  return null;
}

export function findTrapAtTile(
  traps: readonly PressureTrap[],
  gx: number,
  gy: number,
  floorLevel: FloorLevel = 0
): PressureTrap | null {
  for (const trap of traps) {
    if ((trap.floorLevel ?? 0) === floorLevel && trap.gx === gx && trap.gy === gy) return trap;
  }
  return null;
}

export function generateArenaMechanics(params: {
  seed: string;
  level: number;
  width: number;
  height: number;
  tiles: TileType[][];
  trampolines: readonly GridPoint[];
  spawnPoints: readonly GridPoint[];
  blockedTiles?: readonly GridPoint[];
  isBoss?: boolean;
}): { conveyors: ConveyorBelt[]; traps: PressureTrap[] } {
  const { seed, level, width, height, tiles, trampolines, spawnPoints, blockedTiles = [], isBoss } = params;
  const rng = makeLocalRng(`${seed}:mech:${level}`);
  const conveyors: ConveyorBelt[] = [];
  const traps: PressureTrap[] = [];
  const occupied = new Set<string>();

  for (const tr of trampolines) {
    occupied.add(`${tr.x},${tr.y}`);
  }
  for (const bt of blockedTiles) {
    occupied.add(`${bt.x},${bt.y}`);
  }
  const isNearSpawn = (x: number, y: number, minDist: number) =>
    spawnPoints.some((sp) => Math.abs(x - sp.x) + Math.abs(y - sp.y) < minDist);

  const isOpen = (x: number, y: number) =>
    x > 0 &&
    y > 0 &&
    x < width - 1 &&
    y < height - 1 &&
    tiles[y]?.[x] === TileType.EMPTY &&
    !occupied.has(`${x},${y}`) &&
    !isNearSpawn(x, y, 3);

  const dirs: Direction[] = ['right', 'left', 'down', 'up'];
  const targetBeltRuns = isBoss ? 2 : Math.min(3, 1 + Math.floor(level / 2));

  // Build short 2-3 tile conveyor lanes on open floor, optionally pointing straight into a geyser
  for (let attempt = 0; attempt < 180 && conveyors.length < targetBeltRuns * 3; attempt++) {
    const startX = rng.int(2, width - 3);
    const startY = rng.int(2, height - 3);
    const dir = dirs[rng.int(0, dirs.length - 1)];
    const { dx, dy } = directionToVector(dir);
    const len = rng.int(2, 3);

    const cells: GridPoint[] = [];
    let valid = true;
    for (let i = 0; i < len; i++) {
      const cx = startX + dx * i;
      const cy = startY + dy * i;
      if (!isOpen(cx, cy)) {
        valid = false;
        break;
      }
      cells.push({ x: cx, y: cy });
    }
    if (!valid) continue;

    // Ensure the exit tile isn't immediately blocked by a solid wall if length === 2
    const endX = startX + dx * len;
    const endY = startY + dy * len;
    if (tiles[endY]?.[endX] === TileType.WALL) continue;

    for (const c of cells) {
      occupied.add(`${c.x},${c.y}`);
      conveyors.push({
        id: `belt-${level}-${conveyors.length}`,
        floorLevel: 0,
        gx: c.x,
        gy: c.y,
        dir,
        speedPxPerSec: CONVEYOR_SPEED_DEFAULT,
      });
    }
  }

  // Place telegraphed spike/frost pressure traps in open lanes
  const targetTraps = isBoss ? 3 : Math.min(5, 2 + Math.floor(level / 2));
  const candidates: GridPoint[] = [];
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      if (isOpen(x, y)) {
        candidates.push({ x, y });
      }
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  for (const pt of candidates) {
    if (traps.length >= targetTraps) break;
    // Keep traps spaced at least 2 tiles apart so players always have clean detours
    const tooClose = traps.some((t) => Math.abs(t.gx - pt.x) + Math.abs(t.gy - pt.y) < 3);
    if (tooClose) continue;
    const kind: PressureTrapKind = rng.next() < 0.55 ? 'spikes' : 'frost';
    traps.push({
      id: `trap-${level}-${traps.length}`,
      floorLevel: 0,
      gx: pt.x,
      gy: pt.y,
      kind,
      phase: 'armed',
      timerMs: 0,
      hitEntityIds: new Set<string>(),
    });
    occupied.add(`${pt.x},${pt.y}`);
  }

  return { conveyors, traps };
}

export interface ConveyorBombStepResult {
  moved: boolean;
  blocked: boolean;
  px: number;
  py: number;
  gx: number;
  gy: number;
  belt: ConveyorBelt | null;
}

/**
 * Advances an IDLE bomb resting on a conveyor belt while preventing clipping into
 * solid walls, destructible blocks, or other bombs. Chaining onto adjacent belts
 * or directly into a geyser tile happens naturally as its (gx, gy) updates.
 */
export function stepConveyorPushBomb(params: {
  bomb: Pick<BombEntity, 'id' | 'px' | 'py' | 'gx' | 'gy' | 'state' | 'floorLevel'>;
  conveyors: readonly ConveyorBelt[];
  tiles: TileType[][];
  otherBombs: readonly Pick<BombEntity, 'id' | 'gx' | 'gy' | 'state'>[];
  dtSec: number;
  blockedTileKeys?: ReadonlySet<string>;
}): ConveyorBombStepResult {
  const { bomb, conveyors, tiles, otherBombs, dtSec, blockedTileKeys } = params;
  const fallback: ConveyorBombStepResult = {
    moved: false,
    blocked: false,
    px: bomb.px,
    py: bomb.py,
    gx: bomb.gx,
    gy: bomb.gy,
    belt: null,
  };
  if (bomb.state !== 'IDLE' || dtSec <= 0) return fallback;

  const gx = Math.floor(bomb.px / TILE_SIZE);
  const gy = Math.floor(bomb.py / TILE_SIZE);
  const belt = findConveyorAtTile(conveyors, gx, gy, (bomb.floorLevel ?? 0) as FloorLevel);
  if (!belt) return fallback;

  const { dx, dy } = directionToVector(belt.dir);
  const step = belt.speedPxPerSec * dtSec;
  const tileCenterX = gx * TILE_SIZE + TILE_SIZE / 2;
  const tileCenterY = gy * TILE_SIZE + TILE_SIZE / 2;

  // Gently center bomb on the perpendicular axis so it rides straight into the next tile / geyser
  let nextPx = bomb.px + dx * step;
  let nextPy = bomb.py + dy * step;
  const alignStep = Math.min(step * 0.85, 6);
  if (dx !== 0) {
    const offY = tileCenterY - nextPy;
    nextPy += Math.sign(offY) * Math.min(Math.abs(offY), alignStep);
  } else {
    const offX = tileCenterX - nextPx;
    nextPx += Math.sign(offX) * Math.min(Math.abs(offX), alignStep);
  }

  // Check if moving past the center of the current tile toward a blocked neighbor
  const lookAheadX = Math.floor((nextPx + dx * (TILE_SIZE * 0.42)) / TILE_SIZE);
  const lookAheadY = Math.floor((nextPy + dy * (TILE_SIZE * 0.42)) / TILE_SIZE);

  if (lookAheadX !== gx || lookAheadY !== gy) {
    const nextTile = tiles[lookAheadY]?.[lookAheadX];
    const isWallOrBlock = nextTile === undefined || nextTile !== TileType.EMPTY;
    const isBlockedTile = blockedTileKeys?.has(`${lookAheadX},${lookAheadY}`) ?? false;
    const isOccupiedByBomb = otherBombs.some(
      (b) =>
        b.id !== bomb.id &&
        b.state !== 'CARRIED' &&
        b.state !== 'THROWN' &&
        b.gx === lookAheadX &&
        b.gy === lookAheadY
    );
    if (isWallOrBlock || isBlockedTile || isOccupiedByBomb) {
      // Stop cleanly at center of the belt tile without penetrating the obstacle
      const clampedPx = dx > 0 ? Math.min(nextPx, tileCenterX) : dx < 0 ? Math.max(nextPx, tileCenterX) : nextPx;
      const clampedPy = dy > 0 ? Math.min(nextPy, tileCenterY) : dy < 0 ? Math.max(nextPy, tileCenterY) : nextPy;
      return {
        moved: clampedPx !== bomb.px || clampedPy !== bomb.py,
        blocked: true,
        px: clampedPx,
        py: clampedPy,
        gx,
        gy,
        belt,
      };
    }
  }

  const nextGx = Math.floor(nextPx / TILE_SIZE);
  const nextGy = Math.floor(nextPy / TILE_SIZE);
  return {
    moved: nextPx !== bomb.px || nextPy !== bomb.py,
    blocked: false,
    px: nextPx,
    py: nextPy,
    gx: nextGx,
    gy: nextGy,
    belt,
  };
}

export interface TrapStepEvents {
  enteredWarning: boolean;
  triggeredNow: boolean;
  cooledDown: boolean;
}

/**
 * Pure state machine for floor pressure traps:
 * armed -> (entity/bomb steps on) -> warning -> triggered -> cooldown -> armed.
 */
export function stepPressureTrap(
  trap: PressureTrap,
  hasTriggerWeight: boolean,
  dtMs: number
): TrapStepEvents {
  const events: TrapStepEvents = {
    enteredWarning: false,
    triggeredNow: false,
    cooledDown: false,
  };
  if (dtMs <= 0) return events;

  if (trap.phase === 'armed') {
    if (hasTriggerWeight) {
      trap.phase = 'warning';
      trap.timerMs = TRAP_WARNING_MS;
      trap.hitEntityIds?.clear();
      events.enteredWarning = true;
    }
    return events;
  }

  trap.timerMs = Math.max(0, trap.timerMs - dtMs);

  if (trap.phase === 'warning') {
    if (trap.timerMs <= 0) {
      trap.phase = 'triggered';
      trap.timerMs = TRAP_TRIGGERED_MS;
      events.triggeredNow = true;
    }
    return events;
  }

  if (trap.phase === 'triggered') {
    if (trap.timerMs <= 0) {
      trap.phase = 'cooldown';
      trap.timerMs = TRAP_COOLDOWN_MS;
    }
    return events;
  }

  if (trap.phase === 'cooldown' && trap.timerMs <= 0) {
    trap.phase = 'armed';
    trap.timerMs = 0;
    trap.hitEntityIds?.clear();
    events.cooledDown = true;
  }
  return events;
}
