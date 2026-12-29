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
import {
  ActivePressureTrapKind,
  MAGE_SPELL_KINDS,
  NEW_TACTICAL_TRAP_KINDS,
  PRESSURE_TRAP_META,
  getTrapMetaSafe,
} from './trapCatalog';

export const CONVEYOR_SPEED_DEFAULT = 112;
export const CONVEYOR_ENTITY_SPEED_MULT = 0.62;
export const TRAP_WARNING_MS = 550;
export const TRAP_TRIGGERED_MS = 380;
export const TRAP_COOLDOWN_MS = 2400;
export const TRAP_FROST_BOMB_EXTEND_MS = 1200;
export const TRAP_SPIKE_BOMB_FUSE_MS = 180;
export const TRAP_FROST_STUN_MS = 1100;
export const TRAP_BOOST_BOMB_SPEED = 390;
export const TRAP_BOOST_BUFF_MS = 2400;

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
  const blockedTileSet = new Set<string>();
  for (const bt of blockedTiles) {
    blockedTileSet.add(`${bt.x},${bt.y}`);
  }
  const isNearSpawn = (x: number, y: number, minDist: number) =>
    spawnPoints.some((sp) => Math.abs(x - sp.x) + Math.abs(y - sp.y) < minDist);

  const isChokePoint = (x: number, y: number) => {
    const wallLR = tiles[y]?.[x - 1] === TileType.WALL && tiles[y]?.[x + 1] === TileType.WALL;
    const wallUD = tiles[y - 1]?.[x] === TileType.WALL && tiles[y + 1]?.[x] === TileType.WALL;
    return wallLR || wallUD;
  };

  const isOpen = (x: number, y: number) =>
    x > 0 &&
    y > 0 &&
    x < width - 1 &&
    y < height - 1 &&
    tiles[y]?.[x] === TileType.EMPTY &&
    !occupied.has(`${x},${y}`) &&
    !isNearSpawn(x, y, 4);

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

    // Ensure the exit tile isn't blocked by a solid wall or reserved hazard/connector void
    const endX = startX + dx * len;
    const endY = startY + dy * len;
    if (tiles[endY]?.[endX] === TileType.WALL || blockedTileSet.has(`${endX},${endY}`)) continue;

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

  // Place telegraphed legacy + 20 tactical traps in open lanes (skip narrow bottlenecks for fairness)
  const isLargeArena = width >= 25 || height >= 25;
  const targetTraps = isLargeArena
    ? Math.min(18, Math.max(10, Math.floor((width * height) / 68)))
    : isBoss
      ? 4
      : Math.min(6, 2 + Math.floor(level / 2));
  const candidates: GridPoint[] = [];
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      if (isOpen(x, y) && !isChokePoint(x, y)) {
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

  const minSpacing = isLargeArena ? 4 : 3;
  const pickOpenDir = (gx: number, gy: number): Direction => {
    const order: Direction[] = ['right', 'left', 'down', 'up'];
    const scored = order
      .map((d) => {
        const v = directionToVector(d);
        let run = 0;
        for (let step = 1; step <= 4; step++) {
          const tx = gx + v.dx * step;
          const ty = gy + v.dy * step;
          if (tiles[ty]?.[tx] === TileType.EMPTY) run++;
          else break;
        }
        return { d, run };
      })
      .sort((a, b) => b.run - a.run);
    return scored[0]?.d ?? order[rng.int(0, 3)];
  };

  // Shuffled bag so every level/mode gets varied traps from the full 20-trap pool
  const newBag = [...NEW_TACTICAL_TRAP_KINDS];
  for (let i = newBag.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const tmp = newBag[i];
    newBag[i] = newBag[j];
    newBag[j] = tmp;
  }
  let bagIdx = 0;
  let pendingSwapPortal: PressureTrap | null = null;
  let mageCount = 0;
  const maxMages = isLargeArena ? 2 : 1;

  for (const pt of candidates) {
    if (traps.length >= targetTraps) break;
    const tooClose = traps.some((t) => Math.abs(t.gx - pt.x) + Math.abs(t.gy - pt.y) < minSpacing);
    if (tooClose) continue;

    let kind: ActivePressureTrapKind;
    if (pendingSwapPortal) {
      kind = 'swap_portal';
    } else {
      const rollKind = rng.next();
      if (rollKind < 0.3) {
        kind = rollKind < 0.1 ? 'frost' : rollKind < 0.2 ? 'spikes' : 'boost';
      } else {
        let picked = newBag[bagIdx % newBag.length];
        bagIdx += 1;
        if (picked === 'spell_mage' && mageCount >= maxMages) {
          picked = newBag[bagIdx % newBag.length];
          bagIdx += 1;
        }
        kind = picked;
      }
    }

    const meta = PRESSURE_TRAP_META[kind];
    const id = `trap-${level}-${traps.length}`;
    const trap: PressureTrap = {
      id,
      floorLevel: 0,
      gx: pt.x,
      gy: pt.y,
      kind,
      phase: 'armed',
      timerMs:
        kind === 'spell_mage'
          ? rng.int(1200, Math.max(1500, meta.cooldownMs - 200))
          : meta.periodic
            ? rng.int(0, Math.max(400, meta.cooldownMs - 200))
            : 0,
      hitEntityIds: new Set<string>(),
      ...(meta.directional ? { dir: pickOpenDir(pt.x, pt.y) } : {}),
      ...(kind === 'gravity_well' ? { activeState: rng.next() > 0.5 } : {}),
      ...(kind === 'spell_mage'
        ? {
            mageSpellKind: MAGE_SPELL_KINDS[rng.int(0, MAGE_SPELL_KINDS.length - 1)],
            mageAlliedToMonsters: true,
          }
        : {}),
    };
    if (kind === 'spell_mage') {
      mageCount += 1;
    }

    if (kind === 'swap_portal') {
      if (pendingSwapPortal) {
        trap.linkedId = pendingSwapPortal.id;
        pendingSwapPortal.linkedId = trap.id;
        pendingSwapPortal = null;
      } else {
        pendingSwapPortal = trap;
      }
    }

    traps.push(trap);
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
  carryDir: Direction | null;
  finishedExit: boolean;
}

/**
 * Advances an IDLE bomb resting on a conveyor belt while preventing clipping into
 * solid walls, destructible blocks, or other bombs. Chaining onto adjacent belts
 * or directly into a geyser tile happens naturally as its (gx, gy) updates, and
 * exiting off the final belt carries the bomb smoothly to the exact center of the
 * adjacent open tile.
 */
export function stepConveyorPushBomb(params: {
  bomb: Pick<BombEntity, 'id' | 'px' | 'py' | 'gx' | 'gy' | 'state' | 'floorLevel' | 'conveyorCarryDir'>;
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
    carryDir: null,
    finishedExit: false,
  };
  if (bomb.state !== 'IDLE' || dtSec <= 0) return fallback;

  const floorLevel = (bomb.floorLevel ?? 0) as FloorLevel;
  const gx = Math.floor(bomb.px / TILE_SIZE);
  const gy = Math.floor(bomb.py / TILE_SIZE);
  const tileCenterX = gx * TILE_SIZE + TILE_SIZE / 2;
  const tileCenterY = gy * TILE_SIZE + TILE_SIZE / 2;
  const belt = findConveyorAtTile(conveyors, gx, gy, floorLevel);

  if (!belt) {
    // Carry-over onto the adjacent exit tile until reaching its exact center
    let carryDir: Direction | null = null;
    let feedingBelt: ConveyorBelt | null = null;

    if (bomb.conveyorCarryDir) {
      const { dx, dy } = directionToVector(bomb.conveyorCarryDir);
      const prev = findConveyorAtTile(conveyors, gx - dx, gy - dy, floorLevel);
      if (prev && prev.dir === bomb.conveyorCarryDir) {
        carryDir = bomb.conveyorCarryDir;
        feedingBelt = prev;
      }
    } else if (bomb.conveyorCarryDir === undefined) {
      // Legacy fallback when caller does not propagate bomb.conveyorCarryDir:
      // only engage if bomb clearly crossed a feeding belt seam before reaching exit center
      for (const candidateDir of ['right', 'left', 'down', 'up'] as const) {
        const { dx, dy } = directionToVector(candidateDir);
        const prev = findConveyorAtTile(conveyors, gx - dx, gy - dy, floorLevel);
        if (!prev || prev.dir !== candidateDir) continue;
        const rem = (tileCenterX - bomb.px) * dx + (tileCenterY - bomb.py) * dy;
        if (rem > 0.5) {
          carryDir = candidateDir;
          feedingBelt = prev;
          break;
        }
      }
    }

    if (!carryDir) return fallback;

    const tile = tiles[gy]?.[gx];
    const tileBlocked =
      tile === undefined ||
      tile !== TileType.EMPTY ||
      (blockedTileKeys?.has(`${gx},${gy}`) ?? false) ||
      otherBombs.some(
        (b) =>
          b.id !== bomb.id &&
          b.state !== 'CARRIED' &&
          b.state !== 'THROWN' &&
          b.gx === gx &&
          b.gy === gy
      );
    if (tileBlocked) {
      return { ...fallback, blocked: true };
    }

    const { dx, dy } = directionToVector(carryDir);
    const remForward = (tileCenterX - bomb.px) * dx + (tileCenterY - bomb.py) * dy;
    if (remForward <= 0.01 && Math.abs(bomb.px - tileCenterX) <= 0.5 && Math.abs(bomb.py - tileCenterY) <= 0.5) {
      return {
        moved: bomb.px !== tileCenterX || bomb.py !== tileCenterY,
        blocked: false,
        px: tileCenterX,
        py: tileCenterY,
        gx,
        gy,
        belt: null,
        carryDir: null,
        finishedExit: true,
      };
    }

    const speed = feedingBelt?.speedPxPerSec ?? CONVEYOR_SPEED_DEFAULT;
    const step = speed * dtSec;
    const advance = Math.max(0, Math.min(remForward, step));
    let nextPx = bomb.px + dx * advance;
    let nextPy = bomb.py + dy * advance;
    const alignStep = Math.min(step * 0.9, 6);
    if (dx !== 0) {
      const offY = tileCenterY - nextPy;
      nextPy += Math.sign(offY) * Math.min(Math.abs(offY), alignStep);
    } else {
      const offX = tileCenterX - nextPx;
      nextPx += Math.sign(offX) * Math.min(Math.abs(offX), alignStep);
    }

    const remAfter = (tileCenterX - nextPx) * dx + (tileCenterY - nextPy) * dy;
    const reachedCenter = remAfter <= 0.35 && Math.abs(nextPx - tileCenterX) <= 0.6 && Math.abs(nextPy - tileCenterY) <= 0.6;
    if (reachedCenter) {
      nextPx = tileCenterX;
      nextPy = tileCenterY;
    }

    return {
      moved: nextPx !== bomb.px || nextPy !== bomb.py,
      blocked: false,
      px: nextPx,
      py: nextPy,
      gx,
      gy,
      belt: null,
      carryDir: reachedCenter ? null : carryDir,
      finishedExit: reachedCenter,
    };
  }

  const { dx, dy } = directionToVector(belt.dir);
  const step = belt.speedPxPerSec * dtSec;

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
        carryDir: null,
        finishedExit: false,
      };
    }
  }

  const nextGx = Math.floor(nextPx / TILE_SIZE);
  const nextGy = Math.floor(nextPy / TILE_SIZE);
  const nextBelt = findConveyorAtTile(conveyors, nextGx, nextGy, floorLevel);
  const carryDir: Direction | null = nextBelt ? nextBelt.dir : belt.dir;
  return {
    moved: nextPx !== bomb.px || nextPy !== bomb.py,
    blocked: false,
    px: nextPx,
    py: nextPy,
    gx: nextGx,
    gy: nextGy,
    belt,
    carryDir,
    finishedExit: false,
  };
}

export interface ConveyorCarryState {
  dir: Direction;
  targetCx: number;
  targetCy: number;
  speedPxPerSec: number;
  floorLevel: FloorLevel;
}

export interface ConveyorEntityStepResult {
  x: number;
  y: number;
  moved: boolean;
  onBelt: ConveyorBelt | null;
  carryState: ConveyorCarryState | null;
  finishedExit: boolean;
}

/**
 * Advances a grounded entity (player or enemy) along conveyor belts and smoothly
 * carries it off the final belt tile all the way to the exact center of the
 * adjacent open exit tile.
 */
export function stepConveyorCarryEntity(params: {
  x: number;
  y: number;
  width: number;
  height: number;
  floorLevel: FloorLevel;
  conveyors: readonly ConveyorBelt[];
  tiles: TileType[][];
  dtSec: number;
  speedMultiplier?: number;
  carryState?: ConveyorCarryState | null;
  manualInputDir?: { dx: number; dy: number } | null;
  canOccupy: (nx: number, ny: number) => boolean;
}): ConveyorEntityStepResult {
  const {
    x,
    y,
    width,
    height,
    floorLevel,
    conveyors,
    tiles,
    dtSec,
    speedMultiplier = CONVEYOR_ENTITY_SPEED_MULT,
    carryState = null,
    manualInputDir = null,
    canOccupy,
  } = params;

  const unchanged: ConveyorEntityStepResult = {
    x,
    y,
    moved: false,
    onBelt: null,
    carryState: null,
    finishedExit: false,
  };
  if (dtSec <= 0 || conveyors.length === 0) return unchanged;

  const cx = x + width / 2;
  const cy = y + height / 2;
  const gx = Math.floor(cx / TILE_SIZE);
  const gy = Math.floor(cy / TILE_SIZE);
  const belt = findConveyorAtTile(conveyors, gx, gy, floorLevel);

  if (belt) {
    const { dx, dy } = directionToVector(belt.dir);
    const step = belt.speedPxPerSec * speedMultiplier * dtSec;
    const tileCenterX = (gx + 0.5) * TILE_SIZE;
    const tileCenterY = (gy + 0.5) * TILE_SIZE;

    let nx = x + dx * step;
    let ny = y + dy * step;
    const alignStep = Math.min(step * 0.5, 2.2);
    if (dx !== 0) {
      const offY = tileCenterY - (ny + height / 2);
      ny += Math.sign(offY) * Math.min(Math.abs(offY), alignStep);
    } else {
      const offX = tileCenterX - (nx + width / 2);
      nx += Math.sign(offX) * Math.min(Math.abs(offX), alignStep);
    }

    let movedX = x;
    let movedY = y;
    let moved = false;
    if (canOccupy(nx, ny)) {
      movedX = nx;
      movedY = ny;
      moved = true;
    } else {
      const pureX = x + dx * step;
      const pureY = y + dy * step;
      if (canOccupy(pureX, pureY)) {
        movedX = pureX;
        movedY = pureY;
        moved = true;
      }
    }

    if (!moved) {
      return {
        x,
        y,
        moved: false,
        onBelt: belt,
        carryState: null,
        finishedExit: false,
      };
    }

    const exitGx = gx + dx;
    const exitGy = gy + dy;
    const aheadBelt = findConveyorAtTile(conveyors, exitGx, exitGy, floorLevel);
    const exitTile = tiles[exitGy]?.[exitGx];
    const nextCarry: ConveyorCarryState | null =
      !aheadBelt && exitTile === TileType.EMPTY
        ? {
            dir: belt.dir,
            targetCx: (exitGx + 0.5) * TILE_SIZE,
            targetCy: (exitGy + 0.5) * TILE_SIZE,
            speedPxPerSec: belt.speedPxPerSec,
            floorLevel,
          }
        : null;

    return {
      x: movedX,
      y: movedY,
      moved: true,
      onBelt: belt,
      carryState: nextCarry,
      finishedExit: false,
    };
  }

  // Carry-over phase: entity just rode off the final belt tile onto the open adjacent exit tile
  if (carryState && carryState.floorLevel === floorLevel) {
    const { dx, dy } = directionToVector(carryState.dir);
    if (manualInputDir && manualInputDir.dx * dx + manualInputDir.dy * dy < -0.5) {
      return unchanged;
    }

    const remForward = (carryState.targetCx - cx) * dx + (carryState.targetCy - cy) * dy;
    if (remForward < -TILE_SIZE * 0.6) {
      return unchanged;
    }

    const step = carryState.speedPxPerSec * speedMultiplier * dtSec;
    const advance = Math.max(0, Math.min(remForward, step));
    let nx = x + dx * advance;
    let ny = y + dy * advance;
    const alignStep = Math.min(step * 0.65, 2.8);
    if (dx !== 0) {
      const offY = carryState.targetCy - (ny + height / 2);
      ny += Math.sign(offY) * Math.min(Math.abs(offY), alignStep);
    } else {
      const offX = carryState.targetCx - (nx + width / 2);
      nx += Math.sign(offX) * Math.min(Math.abs(offX), alignStep);
    }

    if (!canOccupy(nx, ny)) {
      const pureX = x + dx * advance;
      const pureY = y + dy * advance;
      if (!canOccupy(pureX, pureY)) {
        return unchanged;
      }
      nx = pureX;
      ny = pureY;
    }

    const nextCx = nx + width / 2;
    const nextCy = ny + height / 2;
    const remAfter = (carryState.targetCx - nextCx) * dx + (carryState.targetCy - nextCy) * dy;
    const perpOffset =
      dx !== 0 ? Math.abs(carryState.targetCy - nextCy) : Math.abs(carryState.targetCx - nextCx);

    if (remAfter <= 0.35 && perpOffset <= 1.0) {
      const snapX = carryState.targetCx - width / 2;
      const snapY = carryState.targetCy - height / 2;
      if (canOccupy(snapX, snapY)) {
        nx = snapX;
        ny = snapY;
      }
      return {
        x: nx,
        y: ny,
        moved: true,
        onBelt: null,
        carryState: null,
        finishedExit: true,
      };
    }

    return {
      x: nx,
      y: ny,
      moved: nx !== x || ny !== y,
      onBelt: null,
      carryState,
      finishedExit: false,
    };
  }

  return unchanged;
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
  const meta = getTrapMetaSafe(trap.kind);
  const warningMs = meta?.telegraphMs ?? TRAP_WARNING_MS;
  const triggeredMs = meta?.activeMs ?? TRAP_TRIGGERED_MS;
  const cooldownMs = meta?.cooldownMs ?? TRAP_COOLDOWN_MS;

  if (trap.phase === 'armed') {
    if (hasTriggerWeight) {
      trap.phase = 'warning';
      trap.timerMs = warningMs;
      trap.hitEntityIds?.clear();
      events.enteredWarning = true;
    }
    return events;
  }

  trap.timerMs = Math.max(0, trap.timerMs - dtMs);

  if (trap.phase === 'warning') {
    if (trap.timerMs <= 0) {
      trap.phase = 'triggered';
      trap.timerMs = triggeredMs;
      events.triggeredNow = true;
    }
    return events;
  }

  if (trap.phase === 'triggered') {
    if (trap.timerMs <= 0) {
      trap.phase = 'cooldown';
      trap.timerMs = cooldownMs;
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

/**
 * Chooses the best cardinal launch direction for a bomb triggered by a 'boost' plate:
 * prefers an open direction aligned with an enemy or destructible block downrange.
 */
export function pickBoostTrapDirection(
  tiles: TileType[][],
  gx: number,
  gy: number,
  preferredDir?: Direction | null,
  targetTiles: readonly GridPoint[] = [],
  solidPropKeys?: ReadonlySet<string>
): Direction | null {
  const dirs: Direction[] = preferredDir
    ? [
        preferredDir,
        ...(['right', 'left', 'down', 'up'] as Direction[]).filter((d) => d !== preferredDir),
      ]
    : ['right', 'left', 'down', 'up'];

  let bestDir: Direction | null = null;
  let bestScore = -1;

  for (const dir of dirs) {
    const { dx, dy } = directionToVector(dir);
    const nx = gx + dx;
    const ny = gy + dy;
    if (tiles[ny]?.[nx] !== TileType.EMPTY || solidPropKeys?.has(`${nx},${ny}`)) continue;

    let score = dir === preferredDir ? 2 : 1;
    for (let step = 1; step <= 6; step++) {
      const tx = gx + dx * step;
      const ty = gy + dy * step;
      const t = tiles[ty]?.[tx];
      if (t === undefined || t === TileType.WALL) break;
      if (targetTiles.some((pt) => pt.x === tx && pt.y === ty)) {
        score += Math.max(4, 10 - step);
        break;
      }
      if (t === TileType.BLOCK || solidPropKeys?.has(`${tx},${ty}`)) {
        score += Math.max(1, 5 - Math.floor(step / 2));
        break;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
    }
  }

  return bestDir;
}

